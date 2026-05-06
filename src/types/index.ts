export interface Patient {
  id: string;
  fullName: string;
  email: string;
  phone?: string;
  birthDate?: string;
  gender?: 'male' | 'female' | 'other';
  createdAt: string;
  ownerId: string;
}

export interface Appointment {
  id: string;
  patientId: string;
  patientName?: string;
  date: string;
  status: 'pending' | 'confirmed' | 'cancelled' | 'completed';
  notes?: string;
  ownerId: string;
}

export interface Measurement {
  id: string;
  patientId: string;
  date: string;
  weight: number;
  fatPercentage?: number;
  musclePercentage?: number;
  waterPercentage?: number;
  bmi?: number;
  photoUrl?: string;
  notes?: string;
  ownerId: string;
}

export interface MealPlan {
  id: string;
  patientId: string;
  date: string;
  title: string;
  content: string;
  ownerId: string;
}
