import React, { useState, useEffect } from 'react';
import { 
  collection, 
  query, 
  where, 
  onSnapshot,
  addDoc,
  orderBy,
  updateDoc,
  doc,
  deleteDoc
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { 
  Plus, 
  Calendar as CalendarIcon, 
  Clock, 
  User, 
  CheckCircle2, 
  XCircle,
  MoreVertical,
  Trash2,
  Check
} from 'lucide-react';
import { User as FirebaseUser } from 'firebase/auth';
import { Appointment, Patient } from '../types';
import { motion, AnimatePresence } from 'motion/react';
import { format, startOfDay, endOfDay, addDays, subDays } from 'date-fns';
import { es } from 'date-fns/locale';
import { cn } from '../lib/utils';

interface AppointmentsViewProps {
  user: FirebaseUser;
}

export default function AppointmentsView({ user }: AppointmentsViewProps) {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newAppt, setNewAppt] = useState({
    patientId: '',
    time: '09:00',
    notes: ''
  });

  useEffect(() => {
    // Listen for appointments
    const qAppts = query(
      collection(db, 'appointments'),
      where('ownerId', '==', user.uid),
      orderBy('date')
    );

    const unsubAppts = onSnapshot(qAppts, (snapshot) => {
      const data: Appointment[] = [];
      snapshot.forEach((doc) => {
        data.push({ id: doc.id, ...doc.data() } as Appointment);
      });
      setAppointments(data);
    });

    // Listen for patients to populate dropdown
    const qPatients = query(
      collection(db, 'patients'),
      where('ownerId', '==', user.uid),
      orderBy('fullName')
    );

    const unsubPatients = onSnapshot(qPatients, (snapshot) => {
      const data: Patient[] = [];
      snapshot.forEach((doc) => {
        data.push({ id: doc.id, ...doc.data() } as Patient);
      });
      setPatients(data);
    });

    return () => {
      unsubAppts();
      unsubPatients();
    };
  }, [user.uid]);

  const filteredAppointments = appointments.filter(appt => {
    const apptDate = new Date(appt.date);
    return format(apptDate, 'yyyy-MM-dd') === format(selectedDate, 'yyyy-MM-dd');
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAppt.patientId) return;

    const patient = patients.find(p => p.id === newAppt.patientId);
    
    // Combine selected date with selected time
    const [hours, minutes] = newAppt.time.split(':');
    const apptDateTime = new Date(selectedDate);
    apptDateTime.setHours(parseInt(hours), parseInt(minutes), 0, 0);

    try {
      await addDoc(collection(db, 'appointments'), {
        patientId: newAppt.patientId,
        patientName: patient?.fullName || 'Paciente Desconocido',
        date: apptDateTime.toISOString(),
        status: 'pending',
        notes: newAppt.notes,
        ownerId: user.uid
      });
      setIsModalOpen(false);
      setNewAppt({ patientId: '', time: '09:00', notes: '' });
    } catch (error) {
      console.error("Error adding appointment", error);
    }
  };

  const updateStatus = async (id: string, status: Appointment['status']) => {
    try {
      await updateDoc(doc(db, 'appointments', id), { status });
    } catch (error) {
      console.error("Error updating status", error);
    }
  };

  const deleteAppointment = async (id: string) => {
    if (confirm('¿Estás seguro de eliminar esta cita?')) {
      await deleteDoc(doc(db, 'appointments', id));
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-xl border border-slate-200">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Agenda Semanal</h1>
          <p className="text-slate-500">Gestión de consultas y seguimientos</p>
        </div>
        <button 
          onClick={() => setIsModalOpen(true)}
          className="flex items-center gap-2 bg-accent-green text-white px-5 py-2.5 rounded-lg font-bold hover:opacity-90 transition-all shadow-md active:scale-95"
        >
          <Plus size={20} />
          Agendar Cita +
        </button>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Date Selector */}
        <div className="lg:col-span-1 space-y-4">
          <div className="card p-6 rounded-xl bg-white">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-bold text-slate-700">Explorar</h2>
              <span className="text-[10px] font-bold text-accent-green bg-emerald-50 px-2 py-0.5 rounded uppercase">Hoy</span>
            </div>
            
            <div className="space-y-2">
               {[-1, 0, 1, 2, 3, 4, 5].map((offset) => {
                 const date = addDays(new Date(), offset);
                 const isActive = format(date, 'yyyy-MM-dd') === format(selectedDate, 'yyyy-MM-dd');
                 return (
                   <button
                    key={offset}
                    onClick={() => setSelectedDate(date)}
                    className={cn(
                      "w-full flex items-center justify-between p-3 rounded-lg transition-all border",
                      isActive ? "bg-accent-green text-white border-accent-green shadow-md" : "bg-slate-50 border-slate-100 text-slate-500 hover:bg-slate-100"
                    )}
                   >
                     <div className="text-left leading-tight">
                        <p className={cn("text-[10px] uppercase font-bold", isActive ? "text-white/80" : "text-slate-400")}>{format(date, 'EEE', { locale: es })}</p>
                        <p className="font-bold text-sm tracking-tight">{format(date, 'd MMM', { locale: es })}</p>
                     </div>
                     {isActive && <Check size={14} />}
                   </button>
                 );
               })}
            </div>
            
            <div className="mt-4 pt-4 border-t border-slate-100 flex items-center gap-1.5 text-xs text-slate-400">
              <CalendarIcon size={14} />
              <span>Selecciona una fecha</span>
            </div>
          </div>
        </div>

        {/* Appointments List */}
        <div className="lg:col-span-3 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-slate-800">
              {format(selectedDate, "d 'de' MMMM", { locale: es })}
            </h2>
            <div className="flex gap-2">
              <button 
                onClick={() => setSelectedDate(subDays(selectedDate, 1))}
                className="p-2 border border-slate-200 rounded-lg text-slate-500 hover:bg-white hover:shadow-sm transition-all"
              >
                <ChevronLeft size={18} />
              </button>
              <button 
                onClick={() => setSelectedDate(addDays(selectedDate, 1))}
                className="p-2 border border-slate-200 rounded-lg text-slate-500 hover:bg-white hover:shadow-sm transition-all"
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </div>

          <div className="space-y-4">
             {filteredAppointments.length > 0 ? (
               filteredAppointments.map((appt) => (
                 <motion.div 
                   layout
                   initial={{ opacity: 0, x: -5 }}
                   animate={{ opacity: 1, x: 0 }}
                   key={appt.id}
                   className="card p-4 flex items-center gap-6 group hover:border-accent-green/50 transition-colors bg-white"
                 >
                   <div className="w-14 text-center border-r border-slate-100 pr-4">
                     <p className="text-sm font-bold text-slate-900">{format(new Date(appt.date), 'HH:mm')}</p>
                     <p className="text-[10px] text-slate-400 font-semibold uppercase">hrs</p>
                   </div>
                   
                   <div className="flex-1">
                     <p className="font-bold text-slate-900">{appt.patientName}</p>
                     <p className="text-xs text-slate-500 line-clamp-1">{appt.notes || 'Sin observaciones'}</p>
                   </div>

                   <div className="flex items-center gap-2">
                      <span className={cn(
                        "text-[10px] px-2 py-0.5 rounded-full font-bold uppercase",
                        appt.status === 'pending' ? "bg-amber-50 text-amber-600 border border-amber-100" :
                        appt.status === 'confirmed' ? "bg-indigo-50 text-indigo-600 border border-indigo-100" :
                        appt.status === 'completed' ? "bg-emerald-50 text-emerald-600 border border-emerald-100" :
                        "bg-rose-50 text-rose-600 border border-rose-100"
                      )}>
                        {appt.status === 'pending' ? 'Pendiente' : 
                         appt.status === 'confirmed' ? 'Confirmada' : 
                         appt.status === 'completed' ? 'Completada' : 'Cancelada'}
                      </span>
                      
                      <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                         {appt.status !== 'completed' && appt.status !== 'cancelled' && (
                           <>
                             <button onClick={() => updateStatus(appt.id, 'completed')} className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors" title="Marcar como completada">
                               <Check size={16} />
                             </button>
                             <button onClick={() => updateStatus(appt.id, 'cancelled')} className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg transition-colors" title="Cancelar cita">
                               <XCircle size={16} />
                             </button>
                           </>
                         )}
                         <button onClick={() => deleteAppointment(appt.id)} className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors">
                           <Trash2 size={16} />
                         </button>
                      </div>
                   </div>
                 </motion.div>
               ))
             ) : (
               <div className="py-20 text-center card bg-white">
                 <div className="w-12 h-12 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-3">
                   <Clock className="text-slate-400" />
                 </div>
                 <p className="text-slate-400 italic">No hay citas agendadas para este día.</p>
               </div>
             )}
          </div>
        </div>
      </div>

      {/* New Appointment Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setIsModalOpen(false)} className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" />
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="relative w-full max-w-lg bg-white rounded-xl shadow-2xl overflow-hidden">
              <div className="p-8">
                <h2 className="text-xl font-bold text-slate-800 mb-6">Nueva Cita</h2>
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Paciente</label>
                    <select required className="w-full px-4 py-3 border border-slate-200 rounded-lg focus:ring-2 focus:ring-accent-green/20 focus:border-accent-green focus:outline-none bg-slate-50 font-medium text-sm" value={newAppt.patientId} onChange={e => setNewAppt({...newAppt, patientId: e.target.value})}>
                      <option value="">Selecciona un paciente</option>
                      {patients.map(p => (
                        <option key={p.id} value={p.id}>{p.fullName}</option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Hora</label>
                      <input required type="time" className="w-full px-4 py-3 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-accent-green/20 focus:border-accent-green bg-slate-50 text-sm font-medium" value={newAppt.time} onChange={e => setNewAppt({...newAppt, time: e.target.value})} />
                    </div>
                  </div>
                  <div className="flex gap-3 pt-4">
                    <button type="button" onClick={() => setIsModalOpen(false)} className="flex-1 py-3 px-4 rounded-lg border border-slate-200 text-slate-600 font-bold text-sm">Cancelar</button>
                    <button type="submit" disabled={!newAppt.patientId} className="flex-1 py-3 px-4 rounded-lg bg-accent-green text-white font-bold text-sm tracking-wide shadow-md">Agendar Cita</button>
                  </div>
                </form>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ChevronLeft({ size, className }: { size?: number, className?: string }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="m15 18-6-6 6-6"/></svg>;
}

function ChevronRight({ size, className }: { size?: number, className?: string }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="m9 18 6-6-6-6"/></svg>;
}
