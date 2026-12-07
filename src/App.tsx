import { AppRoutes } from './app/routes';
import { Toaster } from './components/Toaster';

export function App() {
  return (
    <>
      <AppRoutes />
      <Toaster />
    </>
  );
}
