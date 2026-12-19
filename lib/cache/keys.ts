import { buildCacheKey } from '../cache';

export const DoctorCacheKeys = {
  clinics: () => buildCacheKey('doctor', 'clinics:all'),
  doctorClinics: () => buildCacheKey('doctor', 'doctor-clinics:all'),
  clinicGeocode: (q: string) => buildCacheKey('doctor', `geocode:${q.toLowerCase().trim()}`),
  translate: (hash: string) => buildCacheKey('doctor', `translate:${hash}`),
};
