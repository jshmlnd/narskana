import { Route, Routes } from 'react-router-dom';
import { AppShell } from './AppShell';
import { RequireAuth } from './RequireAuth';
import { LoginPage } from '../features/auth/LoginPage';
import { SignupPage } from '../features/auth/SignupPage';
import { LibraryPage } from '../features/decks/LibraryPage';
import { DeckPage } from '../features/decks/DeckPage';
import { UploadPage } from '../features/generate/UploadPage';

const Placeholder = ({ name }: { name: string }) => <h1 className="text-2xl font-bold">{name}</h1>;

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/signup" element={<SignupPage />} />
      <Route element={<RequireAuth><AppShell /></RequireAuth>}>
        <Route path="/" element={<Placeholder name="Home" />} />
        <Route path="/decks" element={<LibraryPage />} />
        <Route path="/decks/:id" element={<DeckPage />} />
        <Route path="/upload" element={<UploadPage />} />
      </Route>
    </Routes>
  );
}
