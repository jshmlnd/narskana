import { Route, Routes } from 'react-router-dom';
import { AppShell } from './AppShell';
import { RequireAuth } from './RequireAuth';
import { LoginPage } from '../features/auth/LoginPage';
import { SignupPage } from '../features/auth/SignupPage';
import { LibraryPage } from '../features/decks/LibraryPage';
import { DeckPage } from '../features/decks/DeckPage';
import { UploadPage } from '../features/generate/UploadPage';
import { HomePage } from '../features/study/HomePage';
import { FlashcardsPage } from '../features/study/FlashcardsPage';
import { QuizPage } from '../features/study/QuizPage';
import { ReviewDraftPage } from '../features/answers/ReviewDraftPage';
import { CheckAnswersPage } from '../features/answers/CheckAnswersPage';
import { ProfilePage } from '../features/profiles/ProfilePage';
import { ExplorePage } from '../features/explore/ExplorePage';
import { AdminPage } from '../features/admin/AdminPage';

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/signup" element={<SignupPage />} />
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
  );
}
