import { createFerramentaHttpRepository } from '@/features/ferramentas/services/createFerramentaHttpRepository';
import { request } from '@/shared/http';

// Implementacao do FerramentaRepository chamando o backend Django
export const ferramentaHttp = createFerramentaHttpRepository(request);
