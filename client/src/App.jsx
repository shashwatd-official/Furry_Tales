import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import RootRoute from './components/RootRoute';
import RequireRole from './components/RequireRole';
import AdopterHome from './pages/AdopterHome';
import AnimalsPage from './pages/AnimalsPage';
import FavoritesPage from './pages/FavoritesPage';
import AdopterApplicationFormPage from './pages/AdopterApplicationFormPage';
import MyApplicationsPage from './pages/MyApplicationsPage';
import StorePage from './pages/StorePage';
import CartPage from './pages/CartPage';
import CheckoutPage from './pages/CheckoutPage';
import MyOrdersPage from './pages/MyOrdersPage';
import CenterDashboard from './pages/CenterDashboard';
import CenterAnimalsPage from './pages/CenterAnimalsPage';
import CenterAnimalFormPage from './pages/CenterAnimalFormPage';
import CenterProfilePage from './pages/CenterProfilePage';
import CenterApplicationsPage from './pages/CenterApplicationsPage';
import OwnerPanel from './pages/OwnerPanel';
import OwnerProductsPage from './pages/OwnerProductsPage';
import OwnerOrdersPage from './pages/OwnerOrdersPage';

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <CartProvider>
          <Routes>
            {/* / → login page if logged out, role page if logged in */}
            <Route path="/" element={<RootRoute />} />

            {/* Adopter-only pages */}
            <Route
              path="/home"
              element={
                <RequireRole allowedRoles={['adopter']}>
                  <AdopterHome />
                </RequireRole>
              }
            />
            <Route
              path="/animals"
              element={
                <RequireRole allowedRoles={['adopter']}>
                  <AnimalsPage />
                </RequireRole>
              }
            />
            <Route
              path="/favorites"
              element={
                <RequireRole allowedRoles={['adopter']}>
                  <FavoritesPage />
                </RequireRole>
              }
            />
            <Route
              path="/apply/:animalId"
              element={
                <RequireRole allowedRoles={['adopter']}>
                  <AdopterApplicationFormPage />
                </RequireRole>
              }
            />
            <Route
              path="/my-applications"
              element={
                <RequireRole allowedRoles={['adopter']}>
                  <MyApplicationsPage />
                </RequireRole>
              }
            />
            <Route
              path="/store"
              element={
                <RequireRole allowedRoles={['adopter']}>
                  <StorePage />
                </RequireRole>
              }
            />
            <Route
              path="/cart"
              element={
                <RequireRole allowedRoles={['adopter']}>
                  <CartPage />
                </RequireRole>
              }
            />
            <Route
              path="/checkout"
              element={
                <RequireRole allowedRoles={['adopter']}>
                  <CheckoutPage />
                </RequireRole>
              }
            />
            <Route
              path="/my-orders"
              element={
                <RequireRole allowedRoles={['adopter']}>
                  <MyOrdersPage />
                </RequireRole>
              }
            />

            {/* Center admin-only pages */}
            <Route
              path="/center"
              element={
                <RequireRole allowedRoles={['center_admin']}>
                  <CenterDashboard />
                </RequireRole>
              }
            />
            <Route
              path="/center/animals"
              element={
                <RequireRole allowedRoles={['center_admin']}>
                  <CenterAnimalsPage />
                </RequireRole>
              }
            />
            <Route
              path="/center/animals/new"
              element={
                <RequireRole allowedRoles={['center_admin']}>
                  <CenterAnimalFormPage />
                </RequireRole>
              }
            />
            <Route
              path="/center/animals/:id/edit"
              element={
                <RequireRole allowedRoles={['center_admin']}>
                  <CenterAnimalFormPage />
                </RequireRole>
              }
            />
            <Route
              path="/center/applications"
              element={
                <RequireRole allowedRoles={['center_admin']}>
                  <CenterApplicationsPage />
                </RequireRole>
              }
            />
            <Route
              path="/center/profile"
              element={
                <RequireRole allowedRoles={['center_admin']}>
                  <CenterProfilePage />
                </RequireRole>
              }
            />

            {/* Owner-only pages */}
            <Route
              path="/owner"
              element={
                <RequireRole allowedRoles={['owner']}>
                  <OwnerPanel />
                </RequireRole>
              }
            />
            <Route
              path="/owner/products"
              element={
                <RequireRole allowedRoles={['owner']}>
                  <OwnerProductsPage />
                </RequireRole>
              }
            />
            <Route
              path="/owner/orders"
              element={
                <RequireRole allowedRoles={['owner']}>
                  <OwnerOrdersPage />
                </RequireRole>
              }
            />

            {/* Catch-all: redirect any unknown URL back to / */}
            <Route path="*" element={<RootRoute />} />
          </Routes>
        </CartProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
