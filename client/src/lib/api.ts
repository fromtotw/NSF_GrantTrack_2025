import { apiRequest } from './queryClient';
import { NSFGrant, GrantStats, GrantFilters } from '@shared/schema';

export interface GrantsResponse {
  grants: NSFGrant[];
  total: number;
}

export const grantsApi = {
  async getGrants(filters?: GrantFilters): Promise<GrantsResponse> {
    const params = new URLSearchParams();
    
    if (filters) {
      Object.entries(filters).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== '') {
          if (Array.isArray(value)) {
            value.forEach(v => params.append(key, v));
          } else {
            params.append(key, value.toString());
          }
        }
      });
    }

    const response = await apiRequest('GET', `/api/grants?${params}`);
    return response.json();
  },

  async refreshData(): Promise<{ success: boolean; message: string }> {
    const response = await apiRequest('POST', '/api/grants/refresh');
    return response.json();
  },

  async fetchHistoricalData(): Promise<{ success: boolean; message: string }> {
    const response = await apiRequest('POST', '/api/grants/fetch-historical');
    return response.json();
  },

  async getStats(): Promise<GrantStats> {
    const response = await apiRequest('GET', '/api/stats');
    return response.json();
  },

  async getCategories(): Promise<string[]> {
    const response = await apiRequest('GET', '/api/categories');
    return response.json();
  },

  async exportGrants(filters?: GrantFilters): Promise<Blob> {
    const params = new URLSearchParams();
    
    if (filters) {
      Object.entries(filters).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== '') {
          if (Array.isArray(value)) {
            value.forEach(v => params.append(key, v));
          } else {
            params.append(key, value.toString());
          }
        }
      });
    }

    const response = await apiRequest('GET', `/api/grants/export?${params}`);
    return response.blob();
  }
};
