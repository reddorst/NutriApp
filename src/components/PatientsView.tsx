import React, { useState, useEffect } from 'react';
import { 
  collection, 
  query, 
  where, 
  onSnapshot,
  addDoc,
  orderBy
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { 
  Search, 
  Plus, 
  Phone, 
  Mail, 
  ChevronRight
} from 'lucide-react';
import { User as FirebaseUser } from 'firebase/auth';
import { Patient } from '../types';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';

interface PatientsViewProps {
  user: FirebaseUser;
  onSelectPatient: (id: string) => void;
}

export default function PatientsView({ user, onSelectPatient }: PatientsViewProps) {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newPatient, setNewPatient] = useState({
    fullName: '',
    email: '',
    phone: '',
    birthDate: '',
    gender: 'female' as Patient['gender']
  });

  useEffect(() => {
    const q = query(
      collection(db, 'patients'), 
      where('ownerId', '==', user.uid),
      orderBy('fullName')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data: Patient[] = [];
      snapshot.forEach((doc) => {
        data.push({ id: doc.id, ...doc.data() } as Patient);
      });
      setPatients(data);
    });

    return () => unsubscribe();
  }, [user.uid]);

  const filteredPatients = patients.filter(p => 
    p.fullName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await addDoc(collection(db, 'patients'), {
        ...newPatient,
        ownerId: user.uid,
        createdAt: new Date().toISOString()
      });
      setIsModalOpen(false);
      setNewPatient({
        fullName: '',
        email: '',
        phone: '',
        birthDate: '',
        gender: 'female'
      });
    } catch (error) {
      console.error("Error adding patient", error);
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-xl border border-slate-200">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Listado de Pacientes</h1>
          <p className="text-slate-500">Expedientes clínicos y control nutricional</p>
        </div>
        <button 
          onClick={() => setIsModalOpen(true)}
          className="flex items-center gap-2 bg-accent-green text-white px-5 py-2.5 rounded-lg font-bold hover:opacity-90 transition-all shadow-md"
        >
          <Plus size={20} />
          Nuevo Paciente +
        </button>
      </header>

      <div className="card overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center gap-3 bg-white">
          <div className="relative flex-1">
            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input 
              type="text" 
              placeholder="Buscar por nombre o correo..."
              className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-accent-green/20 focus:border-accent-green bg-slate-50/50"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-slate-50 text-slate-500 text-[11px] uppercase tracking-wider font-bold">
                <th className="px-6 py-4">Paciente</th>
                <th className="px-6 py-4">Contacto</th>
                <th className="px-6 py-4">Género</th>
                <th className="px-6 py-4">Registro</th>
                <th className="px-6 py-4 text-right">Ver Detalles</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {filteredPatients.map((patient) => (
                <tr 
                  key={patient.id} 
                  onClick={() => onSelectPatient(patient.id)}
                  className="hover:bg-slate-50 transition-colors cursor-pointer group"
                >
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-slate-100 border border-slate-200 text-slate-600 flex items-center justify-center font-bold text-xs">
                        {patient.fullName.charAt(0)}
                      </div>
                      <span className="font-bold text-slate-800 text-sm">{patient.fullName}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="text-xs text-slate-500 flex flex-col gap-1">
                      <div className="flex items-center gap-1.5">{patient.email}</div>
                      {patient.phone && <div className="flex items-center gap-1.5">{patient.phone}</div>}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className={cn(
                      "text-[10px] px-2 py-1 rounded font-bold uppercase border",
                      patient.gender === 'female' ? "bg-rose-50 text-rose-600 border-rose-100" :
                      patient.gender === 'male' ? "bg-blue-50 text-blue-600 border-blue-100" :
                      "bg-slate-100 text-slate-600 border-slate-200"
                    )}>
                      {patient.gender === 'female' ? 'Mujer' : patient.gender === 'male' ? 'Hombre' : 'Otro'}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-xs text-slate-500 font-medium">
                    {new Date(patient.createdAt).toLocaleDateString()}
                  </td>
                  <td className="px-6 py-4 text-right">
                     <ChevronRight size={18} className="inline text-slate-300 group-hover:text-accent-green transition-colors" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setIsModalOpen(false)} className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" />
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="relative w-full max-w-lg bg-white rounded-xl shadow-2xl overflow-hidden">
              <div className="p-8">
                <h2 className="text-xl font-bold text-slate-800 mb-6">Nuevo Expediente</h2>
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Nombre Completo</label>
                    <input required type="text" className="w-full px-4 py-3 border border-slate-200 rounded-lg focus:ring-2 focus:ring-accent-green/20 focus:border-accent-green focus:outline-none bg-slate-50 font-medium text-sm" value={newPatient.fullName} onChange={e => setNewPatient({...newPatient, fullName: e.target.value})} />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Email</label>
                      <input required type="email" className="w-full px-4 py-3 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-accent-green/20 focus:border-accent-green bg-slate-50 text-sm font-medium" value={newPatient.email} onChange={e => setNewPatient({...newPatient, email: e.target.value})} />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Teléfono</label>
                      <input type="tel" className="w-full px-4 py-3 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-accent-green/20 focus:border-accent-green bg-slate-50 text-sm font-medium" value={newPatient.phone} onChange={e => setNewPatient({...newPatient, phone: e.target.value})} />
                    </div>
                  </div>
                  <div className="flex gap-3 pt-4">
                    <button type="button" onClick={() => setIsModalOpen(false)} className="flex-1 py-3 px-4 rounded-lg border border-slate-200 text-slate-600 font-bold text-sm">Cancelar</button>
                    <button type="submit" className="flex-1 py-3 px-4 rounded-lg bg-accent-green text-white font-bold text-sm tracking-wide">Crear Expediente</button>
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

