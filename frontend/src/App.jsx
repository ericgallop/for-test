/**
 * App.jsx — Route table and layout shell.
 */

import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';
import HomePage from './pages/HomePage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import LobbyPage from './pages/LobbyPage';
import GamePage from './pages/GamePage';
import PuzzlesPage from './pages/PuzzlesPage';
import AnalysisPage from './pages/AnalysisPage';
import LeaderboardPage from './pages/LeaderboardPage';
import ProfilePage from './pages/ProfilePage';
import HistoryPage from './pages/HistoryPage';
import SettingsPage from './pages/SettingsPage';
import './styles/global.css';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Navbar />
        <main className="app-main">
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/leaderboard" element={<LeaderboardPage />} />
            <Route path="/players/:username" element={<ProfilePage />} />

            <Route
              path="/play"
              element={<ProtectedRoute><LobbyPage /></ProtectedRoute>}
            />
            <Route
              path="/games/:id"
              element={<ProtectedRoute><GamePage /></ProtectedRoute>}
            />
            <Route
              path="/puzzles"
              element={<ProtectedRoute><PuzzlesPage /></ProtectedRoute>}
            />
            <Route
              path="/analysis"
              element={<ProtectedRoute><AnalysisPage /></ProtectedRoute>}
            />
            <Route
              path="/history"
              element={<ProtectedRoute><HistoryPage /></ProtectedRoute>}
            />
            <Route
              path="/settings"
              element={<ProtectedRoute><SettingsPage /></ProtectedRoute>}
            />

            <Route
              path="*"
              element={(
                <div className="page-loading">
                  Page not found.
                </div>
              )}
            />
          </Routes>
        </main>
      </BrowserRouter>
    </AuthProvider>
  );
}
