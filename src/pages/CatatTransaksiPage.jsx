import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import DashboardLayout from '../components/layout/DashboardLayout';
import {
  BEST_STAFF,
  DASHBOARD_COPY,
  INITIAL_NOTIFICATIONS,
  INITIAL_TOP_MENUS,
  INITIAL_TRANSACTIONS,
} from '../constants/dashboardData';
import TransactionHeroHeader from '../components/transactions/TransactionHeroHeader';
import TransactionForm from '../components/transactions/TransactionForm';
import CashRegisterSummary from '../components/transactions/CashRegisterSummary';
import RecentTransactions from '../components/transactions/RecentTransactions';
import CashierTipsCard from '../components/transactions/CashierTipsCard';

export default function CatatTransaksiPage({
  lang = 'ID',
  setLang,
  darkMode,
  setDarkMode,
}) {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [notifications, setNotifications] = useState(INITIAL_NOTIFICATIONS);
  const [uiState, setUiState] = useState('ready');
  const copy = DASHBOARD_COPY[lang] || DASHBOARD_COPY.ID;
  const [cashSummary, setCashSummary] = useState({
    balance: 4820000,
    initialCash: 500000,
    totalIncome: 5240000,
    incomeCount: 28,
    totalExpense: 420000,
    expenseCount: 3,
    totalSessionCount: 31,
  });
  const [recentList, setRecentList] = useState([
    {
      id: 1,
      title: '3 Pie Labu & Kopi Botol',
      time: '15:42 WIB',
      method: 'Tunai',
      amount: 215000,
      type: 'income',
      tag: 'Penjualan',
    },
    {
      id: 2,
      title: 'Bahan Telur Ayam & Msn',
      time: '14:15 WIB',
      method: 'Tunai Toko',
      amount: 180000,
      type: 'expense',
      tag: 'Bahan Baku',
    },
    {
      id: 3,
      title: 'Bolu Gulung Labu Cokelat',
      time: '13:30 WIB',
      method: 'QRIS BCA',
      amount: 170000,
      type: 'income',
      tag: 'Penjualan',
    },
  ]);

  const handleSaveTransaction = (newTx) => {
    const amount = Number(newTx.amount);
    const transactionDate = new Date(newTx.dateTime);
    const formattedItem = {
      id: Date.now(),
      title: newTx.description || newTx.category,
      time: transactionDate.toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
      }) + ' WIB',
      method: newTx.paymentMethod === 'cash' ? 'Tunai' : 'QRIS / Transfer',
      amount,
      type: newTx.type,
      tag: newTx.category,
    };

    setRecentList((prev) => [formattedItem, ...prev].slice(0, 5));
    setCashSummary((prev) => ({
      ...prev,
      balance: prev.balance + (newTx.type === 'income' ? amount : -amount),
      totalIncome:
        prev.totalIncome + (newTx.type === 'income' ? amount : 0),
      incomeCount: prev.incomeCount + (newTx.type === 'income' ? 1 : 0),
      totalExpense:
        prev.totalExpense + (newTx.type === 'expense' ? amount : 0),
      expenseCount: prev.expenseCount + (newTx.type === 'expense' ? 1 : 0),
      totalSessionCount: prev.totalSessionCount + 1,
    }));
  };

  return (
    <DashboardLayout
      lang={lang}
      setLang={setLang}
      darkMode={darkMode}
      setDarkMode={setDarkMode}
      copy={copy}
      activeMenu="pos-entry"
      onSelectMenu={(menuId) => {
        if (menuId === 'pos-entry') navigate('/catat-transaksi');
        else if (menuId === 'transactions') navigate('/riwayat-transaksi');
        else if (menuId === 'help-center') navigate('/contact-admin');
        else navigate('/dashboard');
      }}
      onLogout={() => navigate('/login')}
      searchQuery={searchQuery}
      setSearchQuery={setSearchQuery}
      transactions={INITIAL_TRANSACTIONS}
      menus={INITIAL_TOP_MENUS}
      staff={BEST_STAFF}
      notifications={notifications}
      onMarkAllNotificationsRead={() =>
        setNotifications((prev) =>
          prev.map((item) => ({ ...item, unread: false })),
        )
      }
      onMarkNotificationRead={(notificationId) =>
        setNotifications((prev) =>
          prev.map((item) =>
            item.id === notificationId ? { ...item, unread: false } : item,
          ),
        )
      }
      onInspectTransaction={() => navigate('/riwayat-transaksi')}
      onOpenRecipeModal={() => navigate('/dashboard')}
      onInspectStaff={() => navigate('/dashboard')}
      uiState={uiState}
      onChangeUiState={setUiState}
    >
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {/* Hero Header */}
        <TransactionHeroHeader
          cashierCode="KASIR AKTIF #01"
          outletName="Pumpkinutfood Gerai Pusat"
          onCancel={() => navigate('/dashboard')}
          onViewHistory={() => navigate('/riwayat-transaksi')}
        />

        {/* Grid Konten Utama */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Kolom Kiri: Form Transaksi (8/12) */}
          <div className="lg:col-span-8">
            <TransactionForm
              onSubmitTransaction={handleSaveTransaction}
              onPrintSlip={(data) => console.log('Cetak slip:', data)}
            />
          </div>

          {/* Kolom Kanan: Ringkasan Kas, Transaksi Terakhir & Tips (4/12) */}
          <div className="space-y-5 lg:col-span-4">
            <CashRegisterSummary
              {...cashSummary}
              onOpenOpname={() => console.log('Buka modal Kas Opname')}
            />
            <RecentTransactions
              transactions={recentList}
              totalSessionCount={cashSummary.totalSessionCount}
              onViewAll={() => navigate('/riwayat-transaksi')}
            />
            <CashierTipsCard
              onOpenSop={() => navigate('/contact-admin')}
            />
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}