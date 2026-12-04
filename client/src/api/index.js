import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  withCredentials: true, // send cookies with every request
});

// Response interceptor: handle 429 Too Many Requests centrally
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 429) {
      let msg = 'Too many attempts. Please wait a few minutes and try again.';
      const headers = error.response.headers || {};
      const retryHeader = headers['retry-after'] || (typeof headers.get === 'function' ? headers.get('retry-after') : null);
      if (retryHeader) {
        const seconds = parseInt(retryHeader, 10);
        if (!isNaN(seconds) && seconds > 0) {
          const minutes = Math.ceil(seconds / 60);
          msg = `Too many attempts. Please wait a few minutes and try again. Try again in about ${minutes} minute${minutes === 1 ? '' : 's'}.`;
        }
      }
      if (!error.response.data || typeof error.response.data !== 'object') {
        error.response.data = {};
      }
      error.response.data.error = msg;
    }
    return Promise.reject(error);
  }
);

// Auth
export const signupAdopter = (data) => api.post('/auth/signup/adopter', data);
export const signupCenter = (formData) =>
  api.post('/auth/signup/center', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
export const login = (data) => api.post('/auth/login', data);
export const logout = () => api.post('/auth/logout');
export const getMe = () => api.get('/auth/me');

// Owner Panel
export const getOwnerCenters = (status = 'pending') =>
  api.get(`/owner/centers?status=${status}`);
export const approveCenter = (id) => api.patch(`/owner/centers/${id}/approve`);
export const rejectCenter = (id, reason) =>
  api.patch(`/owner/centers/${id}/reject`, { reason });
export const suspendCenter = (id) => api.patch(`/owner/centers/${id}/suspend`);
export const reinstateCenter = (id) => api.patch(`/owner/centers/${id}/reinstate`);
export const getCenterDocument = (id) => api.get(`/owner/centers/${id}/document`);

// Center Admin
export const getCenterProfile = () => api.get('/center');
export const updateCenterProfile = (data) => api.patch('/center', data);
export const uploadCenterPhoto = (formData) =>
  api.post('/center/photo', formData, { headers: { 'Content-Type': 'multipart/form-data' } });

// Adopter browsing (Phase 4)
export const getBrowseAnimals = (params, signal) => api.get('/animals', { params, signal });
export const getBrowseAnimal = (id) => api.get(`/animals/${id}`);

// Center Admin (Phase 3)
export const getCenterAnimals = (status) =>
  api.get(status ? `/center/animals?status=${status}` : '/center/animals');

export const updateMyLocation = (data) => api.patch('/me/location', data);

export const createAnimal = (formData) =>
  api.post('/center/animals', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
export const updateAnimal = (id, data) => api.patch(`/center/animals/${id}`, data);
export const removeAnimal = (id) => api.delete(`/center/animals/${id}`);
export const updateAnimalStatus = (id, status) =>
  api.patch(`/center/animals/${id}/status`, { status });
export const replaceAnimalPhoto = (id, formData) =>
  api.post(`/center/animals/${id}/photos`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });

// ── Adopter: Applications (Phase 5A) ────────────────────────────────────────
// These helpers call /api/applications only and are NEVER shared with center pages.

export const submitApplication = (data) => api.post('/applications', data);
export const getMyApplications = () => api.get('/applications/mine');
export const cancelApplication = (id) => api.patch(`/applications/${id}/cancel`);

// ── Adopter: Favorites (Phase 6) ───────────────────────────────────────────
// These helpers call /api/favorites only and are NEVER shared with center pages.

export const getFavorites = () => api.get('/favorites');
export const addFavorite = (animalId) => api.post(`/favorites/${animalId}`);
export const removeFavorite = (animalId) => api.delete(`/favorites/${animalId}`);

// ── Center Admin: Applications (Phase 5B) ────────────────────────────────────
// These helpers call /api/center/* only and are NEVER shared with adopter pages.

export const getCenterApplications = (status) =>
  api.get('/center/applications', { params: status ? { status } : {} });

export const approveCenterApplication = (id, note) =>
  api.patch(`/center/applications/${id}/approve`, { note });

export const rejectCenterApplication = (id, note) =>
  api.patch(`/center/applications/${id}/reject`, { note });

// ── Adopter: Products (Phase 7) ──────────────────────────────────────────────
// These helpers call /api/products only and are NEVER shared with owner pages.

export const getProducts = (params) => api.get('/products', { params });

// ── Adopter: Orders (Phase 7) ────────────────────────────────────────────────
// These helpers call /api/orders only and are NEVER shared with owner pages.

export const placeOrder = (data) => api.post('/orders', data);
export const getMyOrders = () => api.get('/orders/mine');

// ── Owner: Products (Phase 7) ────────────────────────────────────────────────
// These helpers call /api/owner/products only and are NEVER shared with adopter pages.

export const getOwnerProducts = (params) => api.get('/owner/products', { params });
export const createOwnerProduct = (data) => api.post('/owner/products', data);
export const updateOwnerProduct = (id, data) => api.patch(`/owner/products/${id}`, data);
export const archiveOwnerProduct = (id) => api.delete(`/owner/products/${id}`);
export const uploadOwnerProductImage = (id, formData) =>
  api.post(`/owner/products/${id}/image`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });

// ── Owner: Orders (Phase 7) ─────────────────────────────────────────────────
// These helpers call /api/owner/orders only and are NEVER shared with adopter pages.

export const getOwnerOrders = (status) =>
  api.get('/owner/orders', { params: status ? { status } : {} });
export const updateOwnerOrderStatus = (id, status) =>
  api.patch(`/owner/orders/${id}/status`, { status });

export default api;
