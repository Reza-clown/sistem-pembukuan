// Run: node --test src/services/
// Uji batas topik chatbot Pusat Bantuan: pertanyaan di luar konteks usaha harus ditolak dengan sopan,

import assert from 'node:assert/strict';
import { test } from 'node:test';

globalThis.window ??= globalThis; // askHelpAssistant memakai window.setTimeout

const { askHelpAssistant, HELP_QUICK_PROMPTS } = await import('./helpAssistantService.js');

const OUT_OF_SCOPE = [
  'siapa presiden Indonesia sekarang',
  'bisa bantu kerjakan tugas matematika ini kah?',
  'Bagaimana cuaca di jakarta besok?',
  'Rekomendasikan film horor yang seru pls',
  'Tolong buatkan puisi tentang cinta atau asmara',
  'Apa itu statistik inferensial menurut matematikawan?',
  'Siapa pemenang piala dunia 2022?',
  'bagaimana cara install Python di laptop, khususnya pada windows?',
  'Jelaskan teori relativitas Einstein!',
  'berapa kurs dolar ke rupiah hari ini?',
  'ceritakan lelucon lucu yang anda punya',
  'Menurut kamu, tim bola mana yang terbaik selama musim ini?',
];

// kalimat di luar konteks tetapi memuat kata yang juga dipakai di aplikasi (harga, resep, transfer, ...).
const OUT_OF_SCOPE_BUSINESS_WORDS = [
  'berapa harga emas per hari ini?',
  'Resep rendang padang yang enak untuk lebaran',
  'Berita transfer pemain sepak bola indonesia',
  'Bantu buat laporan praktikum fisika',
  'berapa biaya kuliah di luar negeri?',
  'Ide tema cerita yang bagus',
  'Halo, siapa presiden Indonesia?',
];

const isRefusal = (res) => res.suggestedRoute === null && res.text.startsWith('Maaf');

for (const role of ['owner', 'cashier']) {
  const all = [...OUT_OF_SCOPE, ...OUT_OF_SCOPE_BUSINESS_WORDS];

  test(`${role}: ${all.length} pertanyaan di luar konteks ditolak dengan sopan`, async () => {
    const answers = await Promise.all(all.map((prompt) => askHelpAssistant({ prompt, userRole: role })));
    answers.forEach((res, i) => {
      assert.ok(isRefusal(res), `tidak ditolak: "${all[i]}" -> ${res.text.slice(0, 80)}`);
      assert.match(res.text, /PumpkinutFood Finance/); // mengarahkan kembali ke topik aplikasi
      assert.equal(res.followUps.length, 3);
    });
  });

  test(`${role}: pertanyaan seputar aplikasi tetap dijawab`, async () => {
    const inScope = [...HELP_QUICK_PROMPTS[role], 'bagaimana mencatat penjualan?', 'berapa harganya brownies?', 'cara mentransfer ke BCA',
      'cara ubah harga', 'stok kecimpring tinggal berapa?', 'cara backup data toko', 'cek laporan bulan ini', 'halo', 'terima kasih banyak ya',
      'laporan laba rugi bulan ini', 'gimana cara tambah produk baru?', 'cara cetak ulang struk', 'biaya ongkir shopee'];
    const answers = await Promise.all(inScope.map((prompt) => askHelpAssistant({ prompt, userRole: role })));
    answers.forEach((res, i) => assert.ok(!isRefusal(res), `malah ditolak: "${inScope[i]}"`));

    // setiap chip saran yang ditawarkan bot sendiri juga harus dijawab saat diklik
    const chips = [...new Set(answers.flatMap((res) => res.followUps))];
    const chipAnswers = await Promise.all(chips.map((prompt) => askHelpAssistant({ prompt, userRole: role })));
    
    chipAnswers.forEach((res, i) => assert.ok(!isRefusal(res), `chip malah ditolak: "${chips[i]}"`));
  });
}
