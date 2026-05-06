import React, { useState, useEffect } from 'react';
import { 
  collection, 
  query, 
  where, 
  onSnapshot,
  orderBy,
  limit
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { 
  Users, 
  Calendar, 
  Activity, 
  TrendingUp, 
  ArrowUpRight,
  Clock,
  ChevronRight,
  Utensils
} from 'lucide-react';
import { User as FirebaseUser } from 'firebase/auth';
import { Patient, Appointment, Measurement } from '../types';
import { motion } from 'motion/react';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { cn } from '../lib/utils';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area } from 'recharts';

interface DashboardViewProps {
  user: FirebaseUser;
  onSelectPatient: (id: string) => void;
}

export default function DashboardView({ user, onSelectPatient }: DashboardViewProps) {
  const [stats, setStats] = useState({
    totalPatients: 0,
    appointmentsToday: 0,
    newPatientsMonth: 0
  });
  const [recentPatients, setRecentPatients] = useState<Patient[]>([]);
  const [todayAppointments, setTodayAppointments] = useState<Appointment[]>([]);

  useEffect(() => {
    // Stats: Total Patients
    const qPatients = query(collection(db, 'patients'), where('ownerId', '==', user.uid));
    const unsubPatients = onSnapshot(qPatients, (snapshot) => {
      setStats(prev => ({ ...prev, totalPatients: snapshot.size }));
      const recents: Patient[] = [];
      snapshot.forEach(doc => recents.push({ id: doc.id, ...doc.data() } as Patient));
      setRecentPatients(recents.slice(0, 5));
    });

    // Stats: Appointments Today
    const today = format(new Date(), 'yyyy-MM-dd');
    const qAppts = query(
      collection(db, 'appointments'), 
      where('ownerId', '==', user.uid),
      orderBy('date')
    );
    const unsubAppts = onSnapshot(qAppts, (snapshot) => {
      const allAppts: Appointment[] = [];
      snapshot.forEach(doc => allAppts.push({ id: doc.id, ...doc.data() } as Appointment));
      
      const filtered = allAppts.filter(a => format(new Date(a.date), 'yyyy-MM-dd') === today);
      setTodayAppointments(filtered);
      setStats(prev => ({ ...prev, appointmentsToday: filtered.length }));
    });

    return () => {
      unsubPatients();
      unsubAppts();
    };
  }, [user.uid]);

  // Mock data for the overall performance chart
  const data = [
    { name: 'Lun', sv: 4 },
    { name: 'Mar', sv: 7 },
    { name: 'Mie', sv: 5 },
    { name: 'Jue', sv: 8 },
    { name: 'Vie', sv: 6 },
    { name: 'Sab', sv: 3 },
    { name: 'Dom', sv: 2 },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-display font-bold">Resumen General</h1>
        <p className="text-slate-500">Bienvenido de nuevo, {user.displayName?.split(' ')[0]}.</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <StatCard 
          icon={<Users className="text-accent-green" />} 
          label="Total Pacientes" 
          value={stats.totalPatients} 
          trend="+12% este mes"
          trendUp={true}
        />
        <StatCard 
          icon={<Calendar className="text-blue-500" />} 
          label="Citas hoy" 
          value={stats.appointmentsToday} 
          trend="Próxima a las 14:00"
        />
        <StatCard 
          icon={<Activity className="text-accent-green" />} 
          label="Consultas" 
          value="24" 
          trend="+5 vs semana pasada"
          trendUp={true}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Chart Section */}
        <div className="lg:col-span-2 space-y-6">
          <div className="card p-8 bg-white">
            <div className="flex items-center justify-between mb-8">
              <div>
                <h3 className="font-bold text-slate-800 text-lg">Evolución de Mediciones</h3>
                <p className="text-xs text-slate-400">Actividad semanal de pacientes</p>
              </div>
              <select className="text-xs border border-slate-200 rounded p-1.5 bg-white outline-none font-medium">
                <option>Últimos 6 meses</option>
                <option>Mes pasado</option>
              </select>
            </div>
            
            <div className="h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data}>
                  <defs>
                    <linearGradient id="colorSv" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10B981" stopOpacity={0.1}/>
                      <stop offset="95%" stopColor="#10B981" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <Tooltip 
                    contentStyle={{ borderRadius: '12px', border: '1px solid #E2E8F0', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}
                  />
                  <Area type="monotone" dataKey="sv" stroke="#10B981" strokeWidth={3} fillOpacity={1} fill="url(#colorSv)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="card p-6">
            <div className="flex items-center justify-between mb-6">
              <h3 className="font-bold text-slate-700">Agenda Semanal</h3>
              <button className="text-xs font-bold text-accent-green hover:underline">Ver todas</button>
            </div>
            <div className="space-y-4">
              {todayAppointments.length > 0 ? todayAppointments.map(appt => (
                <div key={appt.id} className="flex justify-between items-center pb-4 border-b border-slate-100 last:border-0 last:pb-0">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-center font-bold text-slate-700">
                      {format(new Date(appt.date), 'HH:mm')}
                    </div>
                    <div>
                      <p className="font-bold text-sm text-slate-800">{appt.patientName}</p>
                      <p className="text-xs text-slate-500">Consulta de seguimiento</p>
                    </div>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-1 bg-amber-100 text-amber-700 rounded-full uppercase">Confirmada</span>
                </div>
              )) : (
                <p className="text-center py-6 text-slate-400 italic text-sm">No hay citas para hoy.</p>
              )}
            </div>
          </div>
        </div>

        {/* Sidebar Section */}
        <div className="space-y-6">
          <div className="card p-6">
            <h3 className="font-bold text-slate-700 mb-6">Pacientes Recientes</h3>
            <div className="space-y-5">
              {recentPatients.map(patient => (
                <div 
                  key={patient.id} 
                  onClick={() => onSelectPatient(patient.id)}
                  className="flex items-center gap-3 cursor-pointer group"
                >
                  <div className="w-10 h-10 rounded-full bg-slate-100 border border-slate-200 text-slate-600 flex items-center justify-center font-bold text-xs">
                    {patient.fullName.charAt(0)}
                  </div>
                  <div className="flex-1 overflow-hidden">
                    <p className="text-sm font-bold truncate group-hover:text-accent-green transition-colors">{patient.fullName}</p>
                    <p className="text-[10px] text-slate-400 truncate uppercase tracking-wider">{patient.phone || 'Sin teléfono'}</p>
                  </div>
                  <ChevronRight size={14} className="text-slate-300 group-hover:text-accent-green" />
                </div>
              ))}
              {recentPatients.length === 0 && (
                <p className="text-center py-4 text-slate-400 italic text-xs">Aún no hay pacientes.</p>
              )}
            </div>
            <button className="w-full mt-6 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-600 text-xs font-bold hover:bg-slate-100 transition-colors">
              Ver lista completa
            </button>
          </div>

          <div className="bg-sidebar-bg p-8 rounded-xl text-white shadow-xl flex flex-col items-center text-center">
             <div className="w-12 h-12 bg-white/10 rounded-full flex items-center justify-center mb-4">
               📬
             </div>
             <h3 className="font-bold text-lg mb-2 text-white">Generar Reporte</h3>
             <p className="text-xs text-slate-400 leading-relaxed mb-6">Comparte el reporte evolutivo mensual con tus pacientes de manera automática.</p>
             <button className="w-full py-3 bg-white text-slate-800 rounded-lg text-sm font-bold hover:bg-slate-100 transition-colors">
               Generar y Enviar
             </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ icon, label, value, trend, trendUp }: any) {
  return (
    <div className="card p-6 bg-white flex flex-col">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 bg-slate-50 border border-slate-100 rounded-lg flex items-center justify-center">
          {icon}
        </div>
        <p className="text-slate-500 text-[11px] font-bold uppercase tracking-wider">{label}</p>
      </div>
      <div className="flex items-center justify-between mt-auto">
        <span className="text-3xl font-bold text-slate-800 tracking-tight">{value}</span>
        <div className={cn(
          "text-[10px] font-bold px-2 py-1 rounded-lg",
          trendUp ? "text-emerald-600 bg-emerald-50 border border-emerald-100" : "text-slate-500 bg-slate-50 border border-slate-200"
        )}>
          {trend}
        </div>
      </div>
    </div>
  );
}
