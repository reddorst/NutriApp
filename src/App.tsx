/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  onAuthStateChanged, 
  signInWithPopup, 
  GoogleAuthProvider, 
  signOut,
  User
} from 'firebase/auth';
import { 
  collection, 
  query, 
  where, 
  onSnapshot,
  doc,
  getDocFromServer,
  addDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  orderBy
} from 'firebase/firestore';
import { auth, db } from './lib/firebase';
import { 
  LayoutDashboard, 
  Users, 
  Calendar, 
  Plus, 
  LogOut, 
  Search,
  ChevronRight,
  User as UserIcon,
  Activity,
  Utensils,
  ChevronLeft,
  Settings,
  Bell,
  Mail,
  MoreVertical,
  PlusCircle,
  TrendingUp
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { cn } from './lib/utils';
import { Patient, Appointment, Measurement, MealPlan } from './types';

// Components
import PatientsView from './components/PatientsView';
import AppointmentsView from './components/AppointmentsView';
import DashboardView from './components/DashboardView';
import PatientDetailView from './components/PatientDetailView';

type View = 'dashboard' | 'patients' | 'appointments' | 'settings';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [currentView, setCurrentView] = useState<View>('dashboard');
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setLoading(false);
    });

    // Test connection
    const testConnection = async () => {
      try {
        await getDocFromServer(doc(db, 'test', 'connection'));
      } catch (error) {
        if (error instanceof Error && error.message.includes('permission-denied')) {
          // This is expected if the test/connection doc doesn't exist and we don't have permission to see it
          console.log("Firebase connection established (received permission error as expected)");
        }
      }
    };
    testConnection();

    return () => unsubscribe();
  }, []);

  const handleLogin = async () => {
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
    } catch (error) {
      console.error("Login failed", error);
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
    setCurrentView('dashboard');
    setSelectedPatientId(null);
  };

  if (loading) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-slate-50">
        <motion.div 
          animate={{ rotate: 360 }}
          transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
          className="w-10 h-10 border-4 border-slate-200 border-t-indigo-600 rounded-full"
        />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="h-screen w-full flex flex-col items-center justify-center bg-app-bg p-4">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="card p-10 max-w-md w-full text-center rounded-3xl"
        >
          <div className="w-20 h-20 bg-accent-green rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg shadow-emerald-100">
            <Activity className="text-white w-10 h-10" />
          </div>
          <h1 className="text-3xl font-bold mb-2 tracking-tight">NutriCare Pro</h1>
          <p className="text-slate-500 mb-8">Gestión integral para profesionales de la nutrición.</p>
          
          <button 
            onClick={handleLogin}
            className="w-full py-4 px-6 bg-accent-green hover:opacity-90 text-white rounded-xl font-medium transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-3"
          >
            <img src="https://www.google.com/favicon.ico" className="w-5 h-5 invert" alt="Google" />
            Iniciar con Google
          </button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="h-screen flex bg-app-bg overflow-hidden">
      {/* Sidebar */}
      <motion.aside 
        initial={{ x: -260 }}
        animate={{ x: 0 }}
        className="w-64 bg-sidebar-bg text-slate-300 flex flex-col z-20 shadow-xl h-full"
      >
        <div className="p-6">
          <div className="flex items-center gap-3 mb-10">
            <div className="w-9 h-9 bg-accent-green rounded-lg flex items-center justify-center font-bold text-white text-lg">
              N
            </div>
            <span className="font-bold text-white text-xl tracking-tight">NutriCare Pro</span>
          </div>

          <nav className="space-y-4">
            <SidebarItem 
              icon={<LayoutDashboard size={20} />} 
              label="Dashboard" 
              active={currentView === 'dashboard' && !selectedPatientId} 
              onClick={() => { setCurrentView('dashboard'); setSelectedPatientId(null); }} 
            />
            <SidebarItem 
              icon={<Users size={20} />} 
              label="Pacientes" 
              active={currentView === 'patients' || !!selectedPatientId} 
              onClick={() => { setCurrentView('patients'); setSelectedPatientId(null); }} 
            />
            <SidebarItem 
              icon={<Calendar size={20} />} 
              label="Agenda Semanal" 
              active={currentView === 'appointments'} 
              onClick={() => { setCurrentView('appointments'); setSelectedPatientId(null); }} 
            />
            <SidebarItem 
              icon={<Settings size={20} />} 
              label="Configuración" 
              active={currentView === 'settings'} 
              onClick={() => setCurrentView('settings')} 
            />
          </nav>
        </div>

        <div className="mt-auto p-6 border-t border-slate-700">
          <div className="flex items-center gap-3 mb-4">
            <img 
              src={user.photoURL || `https://ui-avatars.com/api/?name=${user.displayName}`} 
              className="w-10 h-10 rounded-full border border-slate-600"
              alt="Avatar"
            />
            <div className="overflow-hidden">
              <p className="text-sm font-medium text-white truncate">{user.displayName}</p>
              <p className="text-xs text-slate-500 truncate">{user.email}</p>
            </div>
          </div>
          <button 
            onClick={handleLogout}
            className="w-full py-2 flex items-center gap-2 text-xs text-slate-400 hover:text-white transition-colors"
          >
            <LogOut size={14} />
            Cerrar sesión
          </button>
        </div>
      </motion.aside>

      {/* Main Content */}
      <main className="flex-1 overflow-auto relative p-8">
        <AnimatePresence mode="wait">
          {selectedPatientId ? (
            <motion.div
              key="patient-detail"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="min-h-full"
            >
              <PatientDetailView 
                patientId={selectedPatientId} 
                onBack={() => setSelectedPatientId(null)} 
                user={user}
              />
            </motion.div>
          ) : (
            <motion.div
              key={currentView}
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.02 }}
              className="max-w-7xl mx-auto w-full min-h-full"
            >
              {currentView === 'dashboard' && <DashboardView user={user} onSelectPatient={setSelectedPatientId} />}
              {currentView === 'patients' && <PatientsView user={user} onSelectPatient={setSelectedPatientId} />}
              {currentView === 'appointments' && <AppointmentsView user={user} />}
              {currentView === 'settings' && (
                <div className="space-y-6">
                  <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-xl border border-slate-200">
                    <div>
                      <h1 className="text-2xl font-bold text-slate-800 tracking-tight">Configuración del Perfil</h1>
                      <p className="text-slate-500">Administra tus preferencias y datos de acceso</p>
                    </div>
                  </header>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="md:col-span-1">
                      <div className="card p-6 bg-white">
                        <div className="flex flex-col items-center text-center">
                          <div className="w-20 h-20 rounded-2xl bg-slate-100 border border-slate-200 text-slate-600 flex items-center justify-center font-bold text-3xl mb-4">
                            {user?.email?.charAt(0).toUpperCase()}
                          </div>
                          <h3 className="font-bold text-slate-800">{user?.email?.split('@')[0]}</h3>
                          <p className="text-xs text-slate-400 font-medium mb-4">{user?.email}</p>
                          <div className="flex gap-2 w-full">
                            <button className="flex-1 py-2 px-3 border border-slate-200 rounded-lg text-xs font-bold text-slate-600 hover:bg-slate-50 transition-colors">Editar Perfil</button>
                          </div>
                        </div>
                      </div>
                    </div>
                    
                    <div className="md:col-span-2 space-y-6">
                      <div className="card p-8 bg-white">
                        <h3 className="font-bold text-slate-800 mb-6 pb-2 border-b border-slate-100 uppercase text-[10px] tracking-widest text-slate-400">Preferencias de la cuenta</h3>
                        <div className="space-y-4">
                          <div className="flex items-center justify-between p-4 bg-slate-50 rounded-xl border border-slate-100">
                            <div>
                              <p className="text-sm font-bold text-slate-700">Autenticación Multifactor</p>
                              <p className="text-[10px] text-slate-400 font-medium italic">Añade una capa extra de seguridad</p>
                            </div>
                            <div className="w-10 h-5 bg-slate-200 rounded-full relative">
                              <div className="absolute left-0.5 top-0.5 w-4 h-4 bg-white rounded-full shadow-sm" />
                            </div>
                          </div>
                          <div className="flex items-center justify-between p-4 bg-slate-50 rounded-xl border border-slate-100">
                            <div>
                              <p className="text-sm font-bold text-slate-700">Notificaciones por Email</p>
                              <p className="text-[10px] text-slate-400 font-medium italic">Alertas de nuevas citas y mediciones</p>
                            </div>
                            <div className="w-10 h-5 bg-accent-green rounded-full relative">
                              <div className="absolute right-0.5 top-0.5 w-4 h-4 bg-white rounded-full shadow-sm" />
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}

function SidebarItem({ icon, label, active, onClick }: { icon: React.ReactNode, label: string, active?: boolean, onClick: () => void }) {
  return (
    <button 
      onClick={onClick}
      className={cn(
        "w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors",
        active 
          ? "bg-slate-800 text-white" 
          : "text-slate-400 hover:bg-slate-800/50 hover:text-white"
      )}
    >
      <div className="opacity-70">{icon}</div>
      {label}
    </button>
  );
}
