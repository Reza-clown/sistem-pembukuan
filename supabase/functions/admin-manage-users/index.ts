import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const ALLOWED_ROLES = new Set([
  'owner',
  'manager',
  'supervisor',
  'cashier',
  'kitchen',
  'logistics',
]);

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function normalizeRoleId(role: unknown): string {
  const raw = String(role ?? 'cashier').trim().toLowerCase();
  if (raw === 'admin') return 'manager';
  if (raw === 'kasir') return 'cashier';
  if (raw === 'finance' || raw === 'accounting') return 'supervisor';
  if (raw === 'inventory') return 'logistics';
  return ALLOWED_ROLES.has(raw) ? raw : 'cashier';
}

function deriveInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return 'US';
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { status: 200, headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Metode HTTP tidak didukung.' }, 405);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return jsonResponse(
      { error: 'Konfigurasi environment Edge Function belum lengkap.' },
      500,
    );
  }

  const authHeader = req.headers.get('Authorization') ?? '';
  if (!authHeader.toLowerCase().startsWith('bearer ')) {
    return jsonResponse({ error: 'Token otorisasi tidak ditemukan.' }, 401);
  }

  const callerClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });

  const {
    data: { user: callerUser },
    error: callerErr,
  } = await callerClient.auth.getUser();

  if (callerErr || !callerUser) {
    return jsonResponse({ error: 'Sesi pengguna tidak valid atau kedaluwarsa.' }, 401);
  }

  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: callerProfile, error: profileErr } = await supabaseAdmin
    .from('profiles')
    .select('id, full_name, email, role_id, status, is_active, outlet_id')
    .eq('id', callerUser.id)
    .maybeSingle();

  if (
    profileErr ||
    !callerProfile ||
    callerProfile.is_active === false ||
    callerProfile.status === 'inactive' ||
    !['owner', 'manager'].includes(callerProfile.role_id)
  ) {
    return jsonResponse(
      { error: 'Akses ditolak: hanya Owner atau Admin aktif yang diizinkan.' },
      403,
    );
  }

  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: 'Body permintaan harus berupa JSON valid.' }, 400);
  }

  const action = String(body.action ?? '').trim();
  const actorName = callerProfile.full_name || callerProfile.email || 'Owner';

  if (action === 'create_user') {
    const email = String(body.email ?? '').trim().toLowerCase();
    const password = String(body.password ?? '');
    const fullName = String(body.fullName ?? '').trim();
    const roleId = normalizeRoleId(body.roleId ?? 'cashier');
    const outletId = String(body.outletId ?? callerProfile.outlet_id ?? 'OUTLET-001').trim() || 'OUTLET-001';
    const status = body.status === 'inactive' ? 'inactive' : 'active';
    const position = String(body.position ?? '').trim();
    const phone = String(body.phone ?? '').trim();
    const customPermissions =
      body.customPermissions && typeof body.customPermissions === 'object'
        ? body.customPermissions
        : {};

    if (!email || !email.includes('@')) {
      return jsonResponse({ error: 'Format email tidak valid.' }, 400);
    }
    if (password.length < 6) {
      return jsonResponse({ error: 'Kata sandi minimal 6 karakter.' }, 400);
    }
    if (!fullName || fullName.length < 2) {
      return jsonResponse({ error: 'Nama lengkap minimal 2 karakter.' }, 400);
    }

    const { data: createdAuth, error: createErr } =
      await supabaseAdmin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: {
          full_name: fullName,
          role_id: roleId,
          outlet_id: outletId,
        },
      });

    if (createErr || !createdAuth?.user) {
      return jsonResponse(
        { error: createErr?.message || 'Gagal membuat user di Supabase Auth.' },
        400,
      );
    }

    const authUid = createdAuth.user.id;
    const staffId = String(body.staffId ?? '').trim() || null;

    if (staffId) {
      await supabaseAdmin
        .from('staff_members')
        .update({
          auth_user_id: authUid,
          name: fullName,
          initials: deriveInitials(fullName),
          email,
          phone: phone || null,
          position: position || undefined,
          permission_role: roleId,
          status,
        })
        .eq('id', staffId);
    }

    const { data: upsertedProfile, error: upsertErr } = await supabaseAdmin
      .from('profiles')
      .upsert(
        {
          id: authUid,
          staff_id: staffId,
          outlet_id: outletId,
          full_name: fullName,
          email,
          role_id: roleId,
          status,
          is_active: status !== 'inactive',
          custom_permissions: customPermissions,
        },
        { onConflict: 'id' },
      )
      .select('*')
      .single();

    if (upsertErr) {
      return jsonResponse({ error: upsertErr.message }, 400);
    }

    // Pastikan row operasional di staff_members tersinkron dengan profil baru
    let syncedStaff = null;
    const { data: existingStaff } = await supabaseAdmin
      .from('staff_members')
      .select('*')
      .or(`profile_id.eq.${authUid},auth_user_id.eq.${authUid},email.ilike.${email}`)
      .limit(1)
      .maybeSingle();

    if (existingStaff?.id) {
      const staffPatch: Record<string, unknown> = {
        profile_id: authUid,
        auth_user_id: authUid,
        outlet_id: outletId,
        name: fullName,
        initials: deriveInitials(fullName),
        email,
        phone: phone || existingStaff.phone || null,
        permission_role: roleId,
        status,
      };
      if (position) staffPatch.position = position;
      if (body.department) staffPatch.department = String(body.department);
      if (body.defaultShiftId) staffPatch.default_shift_id = String(body.defaultShiftId);
      if (body.shiftStartTime) staffPatch.shift_start_time = String(body.shiftStartTime);
      if (body.shiftEndTime) staffPatch.shift_end_time = String(body.shiftEndTime);
      if (Array.isArray(body.workDays)) staffPatch.work_days = body.workDays;
      if (typeof body.isFlexibleShift === 'boolean') staffPatch.is_flexible_shift = body.isFlexibleShift;
      if (body.drawerCode) staffPatch.drawer_code = String(body.drawerCode);

      const { data: updatedStaff } = await supabaseAdmin
        .from('staff_members')
        .update(staffPatch)
        .eq('id', existingStaff.id)
        .select('*')
        .maybeSingle();

      syncedStaff = updatedStaff || existingStaff;
    }

    await supabaseAdmin.from('access_audit_logs').insert({
      id: `ACC-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
      outlet_id: outletId,
      actor_user_id: callerUser.id,
      actor_name: actorName,
      target_user_id: authUid,
      target_label: `${fullName} (${email})`,
      category: 'user',
      action: 'created',
      summary_id: `Akun ${fullName} (${email}) dibuat oleh ${actorName} dengan role ${roleId}.`,
      summary_en: `Account ${fullName} (${email}) created by ${actorName} with role ${roleId}.`,
    });

    return jsonResponse({
      ok: true,
      user: { id: authUid, email },
      profile: upsertedProfile,
      staff: syncedStaff,
    });
  }

  if (action === 'update_password') {
    let targetUserId = String(body.targetUserId ?? '').trim();
    const targetEmail = String(body.email ?? '').trim().toLowerCase();
    const newPassword = String(body.newPassword ?? '');

    if (newPassword.length < 6) {
      return jsonResponse({ error: 'Kata sandi baru minimal 6 karakter.' }, 400);
    }

    if (!targetUserId && targetEmail) {
      const { data: profByEmail } = await supabaseAdmin
        .from('profiles')
        .select('id, outlet_id, full_name, email')
        .ilike('email', targetEmail)
        .maybeSingle();
      if (profByEmail?.id) {
        targetUserId = profByEmail.id;
      }
    }

    if (!targetUserId) {
      return jsonResponse(
        {
          error:
            'Akun Auth user target belum terdaftar di Supabase Auth. Buat akun Auth terlebih dahulu atau gunakan reset email.',
        },
        404,
      );
    }

    const { error: updErr } = await supabaseAdmin.auth.admin.updateUserById(
      targetUserId,
      { password: newPassword },
    );

    if (updErr) {
      return jsonResponse(
        { error: updErr.message || 'Gagal memperbarui password di Supabase Auth.' },
        400,
      );
    }

    const targetLabel =
      String(body.targetName ?? '').trim() || targetEmail || targetUserId;

    await supabaseAdmin.from('access_audit_logs').insert({
      id: `ACC-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
      outlet_id: callerProfile.outlet_id || 'OUTLET-001',
      actor_user_id: callerUser.id,
      actor_name: actorName,
      target_user_id: targetUserId,
      target_label: targetLabel,
      category: 'password',
      action: 'password_updated',
      summary_id: `Password login ${targetLabel} diperbarui oleh ${actorName} melalui Edge Function.`,
      summary_en: `Login password for ${targetLabel} updated by ${actorName} via Edge Function.`,
    });

    return jsonResponse({ ok: true, targetUserId });
  }

  return jsonResponse({ error: 'Action tidak dikenali.' }, 400);
});
