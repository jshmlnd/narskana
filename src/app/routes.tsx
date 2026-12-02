import { Route, Routes } from 'react-router-dom';
import { AppShell } from './AppShell';
import { RequireAuth } from './RequireAuth';

const Placeholder = ({ name }: { name: string }) => <h1 className="text-2xl font-bold">{name}</h1>;

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<Placeholder name="Login" />} />
      <Route path="/signup" element={<Placeholder name="Sign up" />} />
      <Route element={<RequireAuth><AppShell /></RequireAuth>}>
        <Route path="/" element={<Placeholder name="Home" />} />
        <Route path="/decks" element={<Placeholder name="Library" />} />
        <Route path="/upload" element={<Placeholder name="Upload" />} />
      </Route>
    </Routes>
  );
}
