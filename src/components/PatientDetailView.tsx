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
  deleteDoc,
  getDoc
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { 
  ChevronLeft, 
  User, 
  Mail, 
  Phone, 
  Calendar, 
  Scale, 
  Activity, 
  Utensils, 
  Image as ImageIcon,
  Plus,
  Trash2,
  TrendingUp,
  Brain,
  Download,
  Send,
  MessageSquare,
  Edit2
} from 'lucide-react';
import { User as FirebaseUser } from 'firebase/auth';
import { Patient, Measurement, MealPlan, Appointment } from '../types';
import { motion, AnimatePresence } from 'motion/react';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { cn } from '../lib/utils';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import ReactMarkdown from 'react-markdown';
import { GoogleGenAI } from '@google/genai';

interface PatientDetailViewProps {
  patientId: string;
  onBack: () => void;
  user: FirebaseUser;
}

type Tab = 'overview' | 'measurements' | 'mealplans' | 'photos';

export default function PatientDetailView({ patientId, onBack, user }: PatientDetailViewProps) {
  const [patient, setPatient] = useState<Patient | null>(null);
  const [measurements, setMeasurements] = useState<Measurement[]>([]);
  const [mealPlans, setMealPlans] = useState<MealPlan[]>([]);
  const [activeTab, setActiveTab] = useState<Tab>('overview');
  const [isMeasurementModalOpen, setIsMeasurementModalOpen] = useState(false);
  const [isMealPlanModalOpen, setIsMealPlanModalOpen] = useState(false);
  const [generatingDiet, setGeneratingDiet] = useState(false);

  // Form states
  const [newMeasurement, setNewMeasurement] = useState({
    weight: 0,
    fatPercentage: 0,
    musclePercentage: 0,
    waterPercentage: 0,
    height: 170, // Default in cm for BMI
    notes: ''
  });

  const [newMealPlan, setNewMealPlan] = useState({
    title: '',
    content: ''
  });

  useEffect(() => {
    // Patient Data
    const unsubPatient = onSnapshot(doc(db, 'patients', patientId), (docSnap) => {
      if (docSnap.exists()) {
        setPatient({ id: docSnap.id, ...docSnap.data() } as Patient);
      }
    });

    // Measurements
    const qMeasurements = query(
      collection(db, 'measurements'),
      where('patientId', '==', patientId),
      orderBy('date', 'desc')
    );
    const unsubMeasurements = onSnapshot(qMeasurements, (snapshot) => {
      const data: Measurement[] = [];
      snapshot.forEach(doc => data.push({ id: doc.id, ...doc.data() } as Measurement));
      setMeasurements(data);
    });

    // Meal Plans
    const qMealPlans = query(
      collection(db, 'mealPlans'),
      where('patientId', '==', patientId),
      orderBy('date', 'desc')
    );
    const unsubMealPlans = onSnapshot(qMealPlans, (snapshot) => {
      const data: MealPlan[] = [];
      snapshot.forEach(doc => data.push({ id: doc.id, ...doc.data() } as MealPlan));
      setMealPlans(data);
    });

    return () => {
      unsubPatient();
      unsubMeasurements();
      unsubMealPlans();
    };
  }, [patientId]);

  const handleAddMeasurement = async (e: React.FormEvent) => {
    e.preventDefault();
    // BMI = weight (kg) / height (m)^2
    const heightM = newMeasurement.height / 100;
    const bmi = newMeasurement.weight / (heightM * heightM);

    try {
      await addDoc(collection(db, 'measurements'), {
        patientId,
        date: new Date().toISOString(),
        weight: Number(newMeasurement.weight),
        fatPercentage: Number(newMeasurement.fatPercentage),
        musclePercentage: Number(newMeasurement.musclePercentage),
        waterPercentage: Number(newMeasurement.waterPercentage),
        bmi: Number(bmi.toFixed(1)),
        notes: newMeasurement.notes,
        ownerId: user.uid
      });
      setIsMeasurementModalOpen(false);
      setNewMeasurement({ weight: 0, fatPercentage: 0, musclePercentage: 0, waterPercentage: 0, height: 170, notes: '' });
    } catch (error) {
      console.error("Error adding measurement", error);
    }
  };

  const handleAddMealPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await addDoc(collection(db, 'mealPlans'), {
        patientId,
        date: new Date().toISOString(),
        title: newMealPlan.title,
        content: newMealPlan.content,
        ownerId: user.uid
      });
      setIsMealPlanModalOpen(false);
      setNewMealPlan({ title: '', content: '' });
    } catch (error) {
      console.error("Error adding meal plan", error);
    }
  };

  const generateAIPLAN = async () => {
    if (!patient) return;
    setGeneratingDiet(true);
    setNewMealPlan(prev => ({ ...prev, title: `Plan nutricional personalizado - ${format(new Date(), 'MMM yyyy')}` }));
    
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const lastMeasurement = measurements[0];
      const context = lastMeasurement 
        ? `El paciente pesa ${lastMeasurement.weight}kg, tiene ${lastMeasurement.fatPercentage}% de grasa y un IMC de ${lastMeasurement.bmi}.`
        : "";

      const prompt = `Como nutrióloga experta, crea un plan de alimentación saludable de un día para el paciente ${patient.fullName}. ${context} El plan debe incluir desayuno, colación, comida, colación y cena. Usa un formato de lista claro con Markdown. No incluyas explicaciones largas, solo el plan.`;

      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: prompt
      });

      setNewMealPlan(prev => ({ ...prev, content: response.text || '' }));
    } catch (error) {
      console.error("AI generation failed", error);
    } finally {
      setGeneratingDiet(false);
    }
  };

  if (!patient) return null;

  const lastM = measurements[0];
  const chartData = [...measurements].reverse().map(m => ({
    date: format(new Date(m.date), 'dd/MM'),
    peso: m.weight,
    grasa: m.fatPercentage,
    musculo: m.musclePercentage
  }));

  return (
    <div className="flex flex-col h-full bg-app-bg">
      {/* Header */}
      <div className="bg-white border-b border-slate-200 px-8 py-6 sticky top-0 z-10 shadow-sm">
        <div className="flex items-center gap-6 mb-6">
          <button onClick={onBack} className="p-2 hover:bg-slate-50 rounded-lg text-slate-400 border border-slate-100 transition-colors">
            <ChevronLeft size={20} />
          </button>
          <div className="w-14 h-14 rounded-xl bg-slate-100 border border-slate-200 text-slate-600 flex items-center justify-center font-bold text-xl">
            {patient.fullName.charAt(0)}
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-800 tracking-tight">{patient.fullName}</h1>
            <div className="flex items-center gap-4 text-xs font-medium text-slate-500 mt-1">
              <span className="flex items-center gap-1.5"><Mail size={14} className="text-slate-300" /> {patient.email}</span>
              {patient.phone && <span className="flex items-center gap-1.5"><Phone size={14} className="text-slate-300" /> {patient.phone}</span>}
              <span className="text-[10px] font-bold bg-slate-100 px-1.5 py-0.5 rounded text-slate-400 uppercase tracking-tighter border border-slate-200">Paciente #{patient.id.slice(-6)}</span>
            </div>
          </div>
          <div className="ml-auto flex gap-3">
             <button title="Enviar Reporte" className="p-2.5 border border-slate-200 rounded-lg text-slate-500 hover:bg-slate-50 shadow-sm transition-all group">
               <Send size={18} className="group-hover:text-accent-green" />
             </button>
             <button title="Editar Expediente" className="p-2.5 border border-slate-200 rounded-lg text-slate-500 hover:bg-slate-50 shadow-sm transition-all group">
               <Edit2 size={18} className="group-hover:text-accent-green" />
             </button>
             <button onClick={() => setIsMeasurementModalOpen(true)} className="flex items-center gap-2 bg-accent-green text-white px-5 py-2.5 rounded-lg font-bold text-sm shadow-md hover:opacity-90 active:scale-95 transition-all">
                <Plus size={18} />
                Nueva Consulta
             </button>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <TabButton active={activeTab === 'overview'} onClick={() => setActiveTab('overview')} label="Resumen General" icon={<Activity size={14} />} />
          <TabButton active={activeTab === 'measurements'} onClick={() => setActiveTab('measurements')} label="Seguimiento Antropométrico" icon={<Scale size={14} />} />
          <TabButton active={activeTab === 'mealplans'} onClick={() => setActiveTab('mealplans')} label="Plan Alimenticio" icon={<Utensils size={14} />} />
          <TabButton active={activeTab === 'photos'} onClick={() => setActiveTab('photos')} label="Galería de Avance" icon={<ImageIcon size={14} />} />
        </div>
      </div>

      <div className="p-8 flex-1">
        <AnimatePresence mode="wait">
          {activeTab === 'overview' && (
            <motion.div 
              key="overview"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="grid grid-cols-1 lg:grid-cols-3 gap-8"
            >
              {/* Stats & Last Measurements */}
              <div className="lg:col-span-2 space-y-8">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <HighlightCard label="Peso" value={lastM ? `${lastM.weight} kg` : '--'} subValue={lastM ? `IMC: ${lastM.bmi}` : '--'} />
                  <HighlightCard label="Grasa" value={lastM ? `${lastM.fatPercentage}%` : '--'} color="rose" />
                  <HighlightCard label="Músculo" value={lastM ? `${lastM.musclePercentage}%` : '--'} color="indigo" />
                  <HighlightCard label="Agua" value={lastM ? `${lastM.waterPercentage}%` : '--'} color="cyan" />
                </div>

                <div className="card p-8 bg-white">
                   <div className="flex items-center justify-between mb-8">
                     <h3 className="font-bold text-slate-800 text-lg">Evolución del Paciente</h3>
                     <span className="text-[10px] font-bold text-accent-green flex items-center gap-1 uppercase tracking-widest"><TrendingUp size={12}/> Progresión Positiva</span>
                   </div>
                   <div className="h-[320px] w-full">
                      {measurements.length > 1 ? (
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={chartData}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                            <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#94a3b8' }} />
                            <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#94a3b8' }} />
                            <Tooltip 
                              contentStyle={{ borderRadius: '12px', border: '1px solid #E2E8F0', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}
                            />
                            <Line type="monotone" dataKey="peso" stroke="#10B981" strokeWidth={4} dot={{ r: 4, fill: '#10B981', strokeWidth: 2, stroke: '#fff' }} />
                            <Line type="monotone" dataKey="grasa" stroke="#3b82f6" strokeWidth={2} dot={false} strokeDasharray="5 5" />
                          </LineChart>
                        </ResponsiveContainer>
                      ) : (
                        <div className="h-full flex items-center justify-center text-slate-400 italic text-sm border-2 border-dashed border-slate-100 rounded-xl">
                          Se necesitan al menos 2 mediciones para proyectar el avance.
                        </div>
                      )}
                   </div>
                </div>
              </div>

              {/* Patient Info Sidebar */}
              <div className="space-y-6">
                <div className="card p-6 bg-white overflow-hidden">
                   <h3 className="font-bold text-slate-800 mb-6 pb-2 border-b border-slate-100">Expediente Clínico</h3>
                   <div className="space-y-5">
                     <InfoRow label="Edad Actual" value="28 años" />
                     <InfoRow label="Estatura" value="172 cm" />
                     <InfoRow label="Nacimiento" value={patient.birthDate ? format(new Date(patient.birthDate), 'd MMM yyyy', { locale: es }) : '--'} />
                     <InfoRow label="Género" value={patient.gender === 'female' ? 'Mujer' : 'Hombre'} />
                   </div>
                </div>

                <div className="card p-8 bg-sidebar-bg text-white shadow-xl">
                   <h3 className="font-bold mb-4 flex items-center gap-2 text-accent-green"><Brain size={18} /> Resumen de Control</h3>
                   <p className="text-xs text-slate-400 leading-relaxed mb-6 font-medium">
                     {lastM?.notes || "No se han registrado observaciones clínicas relevantes en el último control realizado."}
                   </p>
                   <button className="text-[10px] font-bold text-accent-green uppercase tracking-widest flex items-center gap-2 hover:opacity-80 transition-opacity">
                     Actualizar Notas <Edit2 size={12} />
                   </button>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'measurements' && (
            <motion.div 
               key="measurements"
               initial={{ opacity: 0, x: 10 }}
               animate={{ opacity: 1, x: 0 }}
               className="space-y-6"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-xl font-bold text-slate-800">Historial de Mediciones</h3>
                <button 
                  onClick={() => setIsMeasurementModalOpen(true)}
                  className="flex items-center gap-2 bg-accent-green text-white px-4 py-2 rounded-lg text-sm font-bold shadow-md hover:opacity-90 transition-all"
                >
                  <Plus size={18} /> Nueva Medición
                </button>
              </div>

              <div className="card rounded-xl overflow-hidden bg-white">
                 <table className="w-full text-left">
                   <thead>
                     <tr className="bg-slate-50 text-[10px] uppercase font-bold text-slate-400 tracking-widest px-6 border-b border-slate-100">
                       <th className="px-6 py-4">Fecha</th>
                       <th className="px-6 py-4">Peso</th>
                       <th className="px-6 py-4">Grasa %</th>
                       <th className="px-6 py-4">Músculo %</th>
                       <th className="px-6 py-4">Agua %</th>
                       <th className="px-6 py-4">IMC</th>
                       <th className="px-6 py-4 text-right pr-10">Acciones</th>
                     </tr>
                   </thead>
                   <tbody className="divide-y divide-slate-100">
                     {measurements.map(m => (
                       <tr key={m.id} className="hover:bg-slate-50/50 transition-colors group">
                         <td className="px-6 py-4 text-sm font-bold text-slate-700">{format(new Date(m.date), 'dd/MM/yyyy')}</td>
                         <td className="px-6 py-4 text-sm font-medium">{m.weight} kg</td>
                         <td className="px-6 py-4 text-sm text-rose-600 font-bold">{m.fatPercentage}%</td>
                         <td className="px-6 py-4 text-sm text-blue-600 font-bold">{m.musclePercentage}%</td>
                         <td className="px-6 py-4 text-sm text-cyan-600 font-bold">{m.waterPercentage}%</td>
                         <td className="px-6 py-4"><span className="text-[10px] px-2 py-0.5 bg-slate-100 text-slate-500 rounded font-bold border border-slate-200">{m.bmi}</span></td>
                         <td className="px-6 py-4 text-right pr-6">
                           <button className="p-2 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all opacity-0 group-hover:opacity-100"><Trash2 size={16} /></button>
                         </td>
                       </tr>
                     ))}
                   </tbody>
                 </table>
              </div>
            </motion.div>
          )}

          {activeTab === 'mealplans' && (
            <motion.div 
               key="mealplans"
               initial={{ opacity: 0, x: 10 }}
               animate={{ opacity: 1, x: 0 }}
               className="space-y-6"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-xl font-bold text-slate-800 tracking-tight">Planes Alimenticios</h3>
                <div className="flex gap-3">
                  <button 
                    onClick={() => { setIsMealPlanModalOpen(true); }}
                    className="flex items-center gap-2 border border-slate-200 text-slate-600 bg-white px-4 py-2 rounded-lg text-sm font-bold hover:bg-slate-50 transition-all font-display shadow-sm"
                  >
                    <Plus size={18} /> Crear vacío
                  </button>
                  <button 
                    onClick={() => { setIsMealPlanModalOpen(true); generateAIPLAN(); }}
                    className="flex items-center gap-2 bg-sidebar-bg text-white px-4 py-2 rounded-lg text-sm font-bold hover:bg-slate-800 transition-all shadow-md"
                  >
                    <Brain size={18} className="text-accent-green" /> Inteligencia Artificial
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                 {mealPlans.map(plan => (
                   <div key={plan.id} className="card p-8 bg-white flex flex-col group relative overflow-hidden border-t-4 border-t-accent-green">
                      <div className="flex items-center justify-between mb-6">
                         <span className="text-[10px] font-bold text-accent-green bg-emerald-50 px-2 py-1 rounded uppercase tracking-widest border border-accent-green/10">Plan Nutricional</span>
                         <span className="text-[10px] uppercase font-bold text-slate-400 tracking-widest">{format(new Date(plan.date), 'dd MMM yyyy', { locale: es })}</span>
                      </div>
                      <h4 className="font-bold mb-4 text-xl text-slate-800 leading-tight">{plan.title}</h4>
                      <div className="text-xs text-slate-500 line-clamp-4 overflow-hidden mb-8 italic markdown-body leading-relaxed bg-slate-50 p-4 rounded-lg border border-slate-100">
                         <ReactMarkdown>{plan.content}</ReactMarkdown>
                      </div>
                      <div className="mt-auto flex items-center justify-between pt-6 border-t border-slate-50">
                         <div className="flex gap-2">
                           <button className="p-2 hover:bg-emerald-50 hover:text-accent-green rounded-lg text-slate-400 transition-all border border-slate-100" title="Descargar PDF">
                             <Download size={16} />
                           </button>
                           <button className="p-2 hover:bg-emerald-50 hover:text-accent-green rounded-lg text-slate-400 transition-all border border-slate-100" title="Enviar por Email">
                             <Mail size={16} />
                           </button>
                         </div>
                         <button className="px-5 py-2 bg-slate-900 text-white rounded-lg text-[10px] font-bold uppercase tracking-widest hover:bg-slate-800 transition-all shadow-md">
                           Ver Detalles
                         </button>
                      </div>
                      <button className="absolute top-4 right-4 p-2 bg-white text-slate-300 hover:text-rose-500 rounded-lg opacity-0 group-hover:opacity-100 transition-all border border-slate-100 shadow-sm">
                        <Trash2 size={14} />
                      </button>
                   </div>
                 ))}
                 {mealPlans.length === 0 && (
                   <div className="col-span-2 py-24 text-center card bg-white border-2 border-dashed border-slate-100">
                     <Utensils className="mx-auto text-slate-100 mb-4" size={48} />
                     <p className="text-slate-400 font-bold uppercase text-[10px] tracking-widest">Sin planes de alimentación</p>
                     <p className="text-slate-300 text-sm mt-1">Crea un nuevo plan manual o usa la IA para comenzar.</p>
                   </div>
                 )}
              </div>
            </motion.div>
          )}

          {activeTab === 'photos' && (
            <motion.div 
              key="photos"
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              className="space-y-8"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-xl font-bold text-slate-800">Galería de Progreso</h3>
                <button className="flex items-center gap-2 bg-accent-green text-white px-4 py-2 rounded-lg text-sm font-bold shadow-md hover:opacity-90 transition-all">
                  <Plus size={18} /> Subir Foto
                </button>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                 <div className="space-y-4">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest pl-2">Estado Inicial</p>
                    <div className="aspect-[3/4] bg-white rounded-xl border-2 border-dashed border-slate-200 flex items-center justify-center overflow-hidden hover:border-accent-green/30 transition-colors group cursor-pointer shadow-sm">
                       <div className="text-center p-6">
                         <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-4 border border-slate-100 group-hover:bg-emerald-50 transition-colors">
                           <ImageIcon size={32} className="text-slate-300 group-hover:text-accent-green" />
                         </div>
                         <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Inicio del Proceso</p>
                         <p className="text-[9px] text-slate-300 mt-1">Sube la comparativa inicial</p>
                       </div>
                    </div>
                 </div>
                 <div className="space-y-4">
                    <p className="text-[10px] font-bold text-accent-green uppercase tracking-widest pl-2">Estado Actual</p>
                    <div className="aspect-[3/4] bg-white rounded-xl border-2 border-dashed border-accent-green/20 flex items-center justify-center overflow-hidden hover:border-accent-green/50 transition-colors group cursor-pointer shadow-sm">
                       <div className="text-center p-6">
                         <div className="w-16 h-16 bg-emerald-50 rounded-full flex items-center justify-center mx-auto mb-4 border border-emerald-100 group-hover:scale-110 transition-transform">
                           <ImageIcon size={32} className="text-accent-green" />
                         </div>
                         <p className="text-[10px] font-bold text-accent-green uppercase tracking-widest">Actualización Hoy</p>
                         <p className="text-[9px] text-slate-400 mt-1">Registra el avance actual</p>
                       </div>
                    </div>
                 </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Measurement Modal */}
      <AnimatePresence>
        {isMeasurementModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setIsMeasurementModalOpen(false)} className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" />
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="relative w-full max-w-lg bg-white rounded-xl shadow-2xl overflow-hidden">
              <div className="p-8">
                <h2 className="text-xl font-bold text-slate-800 mb-1">Registrar Medición</h2>
                <p className="text-xs text-slate-500 mb-6">Ingresa los datos biométricos de la báscula especial.</p>
                
                <form onSubmit={handleAddMeasurement} className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Peso (kg)</label>
                      <input required type="number" step="0.1" className="w-full px-4 py-3 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-accent-green/20 focus:border-accent-green bg-slate-50 text-sm font-medium" value={newMeasurement.weight} onChange={e => setNewMeasurement({...newMeasurement, weight: Number(e.target.value)})} />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Estatura (cm)</label>
                      <input required type="number" className="w-full px-4 py-3 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-accent-green/20 focus:border-accent-green bg-slate-50 text-sm font-medium" value={newMeasurement.height} onChange={e => setNewMeasurement({...newMeasurement, height: Number(e.target.value)})} />
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Grasa %</label>
                      <input type="number" step="0.1" className="w-full px-4 py-3 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-accent-green/20 focus:border-accent-green bg-slate-50 text-sm font-medium" value={newMeasurement.fatPercentage} onChange={e => setNewMeasurement({...newMeasurement, fatPercentage: Number(e.target.value)})} />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Músculo %</label>
                      <input type="number" step="0.1" className="w-full px-4 py-3 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-accent-green/20 focus:border-accent-green bg-slate-50 text-sm font-medium" value={newMeasurement.musclePercentage} onChange={e => setNewMeasurement({...newMeasurement, musclePercentage: Number(e.target.value)})} />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Agua %</label>
                      <input type="number" step="0.1" className="w-full px-4 py-3 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-accent-green/20 focus:border-accent-green bg-slate-50 text-sm font-medium" value={newMeasurement.waterPercentage} onChange={e => setNewMeasurement({...newMeasurement, waterPercentage: Number(e.target.value)})} />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Notas Clínicas</label>
                    <textarea rows={2} className="w-full px-4 py-3 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-accent-green/20 focus:border-accent-green bg-slate-50 text-sm font-medium" value={newMeasurement.notes} onChange={e => setNewMeasurement({...newMeasurement, notes: e.target.value})} placeholder="Observaciones físicas, apetito, etc." />
                  </div>
                  <div className="pt-4 flex gap-3">
                    <button type="button" onClick={() => setIsMeasurementModalOpen(false)} className="flex-1 py-3 border border-slate-200 rounded-lg font-bold text-slate-600 text-sm">Cancelar</button>
                    <button type="submit" className="flex-1 py-3 bg-accent-green text-white rounded-lg font-bold text-sm shadow-md hover:opacity-90 active:scale-95 transition-all">Guardar Medición</button>
                  </div>
                </form>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Meal Plan Modal */}
      <AnimatePresence>
        {isMealPlanModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setIsMealPlanModalOpen(false)} className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" />
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="relative w-full max-w-2xl bg-white rounded-xl shadow-2xl overflow-hidden">
              <div className="p-10">
                <div className="flex items-center justify-between mb-8">
                  <div>
                    <h2 className="text-xl font-bold text-slate-800 mb-1">Diseño de Plan Alimenticio</h2>
                    <p className="text-xs text-slate-500">Configura la guía nutricional personalizada.</p>
                  </div>
                  {generatingDiet && (
                    <div className="flex items-center gap-2 text-accent-green text-[10px] font-bold animate-pulse uppercase tracking-widest px-3 py-1 bg-emerald-50 rounded-full border border-accent-green/20">
                      <Brain size={14} /> IA Generando...
                    </div>
                  )}
                </div>
                
                <form onSubmit={handleAddMealPlan} className="space-y-6">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Nombre del Plan</label>
                    <input required type="text" className="w-full px-4 py-3 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-accent-green/20 focus:border-accent-green bg-slate-50 text-sm font-medium" value={newMealPlan.title} onChange={e => setNewMealPlan({...newMealPlan, title: e.target.value})} placeholder="Ej. Dieta Hipercalórica Fase 1" />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Menu Detallado (Soporta Markdown)</label>
                    <textarea required rows={8} className="w-full px-4 py-3 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-accent-green/20 focus:border-accent-green bg-slate-50 font-mono text-sm leading-relaxed" value={newMealPlan.content} onChange={e => setNewMealPlan({...newMealPlan, content: e.target.value})} placeholder="### Desayuno\n- Huevo revuelto con espinacas\n- 1 taza de avena..." />
                  </div>
                  <div className="pt-4 flex gap-3">
                    <button type="button" onClick={() => setIsMealPlanModalOpen(false)} className="flex-1 py-3 border border-slate-200 rounded-lg font-bold text-slate-600 text-sm">Cerrar</button>
                    <button type="submit" disabled={generatingDiet} className="flex-1 py-3 bg-accent-green text-white rounded-lg font-bold text-sm shadow-md hover:opacity-90 active:scale-95 disabled:opacity-50 transition-all">Publicar Plan</button>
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

function TabButton({ active, onClick, label, icon }: { active: boolean, onClick: () => void, label: string, icon: React.ReactNode }) {
  return (
    <button 
      onClick={onClick}
      className={cn(
        "flex items-center gap-2 px-4 py-2 text-[11px] font-bold uppercase tracking-wider transition-all rounded-lg border",
        active 
          ? "bg-slate-900 text-white border-slate-900 shadow-md" 
          : "text-slate-400 hover:text-slate-600 border-transparent hover:bg-slate-50"
      )}
    >
      {icon}
      {label}
    </button>
  );
}

function HighlightCard({ label, value, subValue, color = 'emerald' }: any) {
  const borderColors: any = {
    indigo: 'border-blue-100 bg-blue-50/30 text-blue-700',
    rose: 'border-rose-100 bg-rose-50/30 text-rose-700',
    emerald: 'border-emerald-100 bg-emerald-50/30 text-emerald-700',
    cyan: 'border-cyan-100 bg-cyan-50/30 text-cyan-700',
    slate: 'bg-white border-slate-100 text-slate-900',
    accent: 'border-accent-green/20 bg-emerald-50/30 text-emerald-700',
  };

  const finalColor = color === 'emerald' ? 'accent' : color;

  return (
    <div className={cn("p-5 rounded-xl border-t-4 bg-white shadow-sm flex flex-col", borderColors[finalColor] || borderColors.slate)}>
      <p className="text-[10px] uppercase font-bold tracking-widest mb-1 opacity-70 text-slate-400">{label}</p>
      <div className="flex items-baseline gap-1">
        <p className="text-2xl font-bold tracking-tight text-slate-800">{value}</p>
      </div>
      {subValue && <p className="text-[10px] font-bold text-slate-400 mt-1 uppercase">{subValue}</p>}
    </div>
  );
}

function InfoRow({ label, value }: { label: string, value: string }) {
  return (
    <div className="flex items-center justify-between py-2 border-b border-slate-50 last:border-0 group">
      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest group-hover:text-slate-500 transition-colors">{label}</span>
      <span className="text-sm font-bold text-slate-800">{value}</span>
    </div>
  );
}
