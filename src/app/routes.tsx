import { lazy, Suspense, type ComponentType } from 'react';
import { Route, Routes } from 'react-router-dom';
import { AppShell } from './AppShell';
import { RequireAuth } from './RequireAuth';
import { Spinner } from '../components/Spinner';

// Each page loads when first opened, so phones download only the shell plus the page in use.
const page = <K extends string>(load: () => Promise<Record<K, ComponentType>>, name: K) =>
  lazy(() => load().then((m) => ({ default: m[name] })));

const LoginPage = page(() => import('../features/auth/LoginPage'), 'LoginPage');
const SignupPage = page(() => import('../features/auth/SignupPage'), 'SignupPage');
const FinishSignupPage = page(() => import('../features/auth/FinishSignupPage'), 'FinishSignupPage');
const LibraryPage = page(() => import('../features/decks/LibraryPage'), 'LibraryPage');
const DeckPage = page(() => import('../features/decks/DeckPage'), 'DeckPage');
const UploadPage = page(() => import('../features/generate/UploadPage'), 'UploadPage');
const HomePage = page(() => import('../features/study/HomePage'), 'HomePage');
const FlashcardsPage = page(() => import('../features/study/FlashcardsPage'), 'FlashcardsPage');
const QuizPage = page(() => import('../features/study/QuizPage'), 'QuizPage');
const ReviewDraftPage = page(() => import('../features/answers/ReviewDraftPage'), 'ReviewDraftPage');
const CheckAnswersPage = page(() => import('../features/answers/CheckAnswersPage'), 'CheckAnswersPage');
const ProfilePage = page(() => import('../features/profiles/ProfilePage'), 'ProfilePage');
const ExplorePage = page(() => import('../features/explore/ExplorePage'), 'ExplorePage');
const AdminPage = page(() => import('../features/admin/AdminPage'), 'AdminPage');

export function AppRoutes() {
  return (
    <Suspense fallback={<Spinner />}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="/welcome" element={<FinishSignupPage />} />
        <Route element={<RequireAuth><AppShell /></RequireAuth>}>
          <Route path="/" element={<HomePage />} />
          <Route path="/decks" element={<LibraryPage />} />
          <Route path="/decks/:id" element={<DeckPage />} />
          <Route path="/upload" element={<UploadPage />} />
          <Route path="/decks/:id/flashcards" element={<FlashcardsPage />} />
          <Route path="/decks/:id/quiz" element={<QuizPage />} />
          <Route path="/decks/:id/review" element={<ReviewDraftPage />} />
          <Route path="/decks/:id/check" element={<CheckAnswersPage />} />
          <Route path="/u/:username" element={<ProfilePage />} />
          <Route path="/explore" element={<ExplorePage />} />
          <Route path="/admin" element={<AdminPage />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
