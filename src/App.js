import { useState } from 'react';
import Auth from './components/Auth';
import Chat from './components/Chat';
import YouTubeChannelDownload from './components/YouTubeChannelDownload';
import './App.css';

function parseStoredUser() {
  try {
    const raw = localStorage.getItem('chatapp_user');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.username ? parsed : null;
  } catch {
    const raw = localStorage.getItem('chatapp_user');
    if (typeof raw === 'string' && raw) return { username: raw, firstName: null, lastName: null };
    return null;
  }
}

function App() {
  const [user, setUser] = useState(parseStoredUser);
  const [activeTab, setActiveTab] = useState('chat');

  const handleLogin = (userData) => {
    const { username, firstName, lastName } = userData;
    const toStore = { username, firstName: firstName ?? null, lastName: lastName ?? null };
    localStorage.setItem('chatapp_user', JSON.stringify(toStore));
    setUser(toStore);
  };

  const handleLogout = () => {
    localStorage.removeItem('chatapp_user');
    setUser(null);
  };

  if (user) {
    return (
      <div className="app-logged-in">
        <nav className="app-tabs">
          <button
            type="button"
            className={`app-tab ${activeTab === 'chat' ? 'active' : ''}`}
            onClick={() => setActiveTab('chat')}
          >
            Chat
          </button>
          <button
            type="button"
            className={`app-tab ${activeTab === 'youtube' ? 'active' : ''}`}
            onClick={() => setActiveTab('youtube')}
          >
            YouTube Channel Download
          </button>
        </nav>
        {activeTab === 'chat' && (
          <Chat
            username={user.username}
            firstName={user.firstName}
            lastName={user.lastName}
            onLogout={handleLogout}
          />
        )}
        {activeTab === 'youtube' && (
          <YouTubeChannelDownload onLogout={handleLogout} onNavigateToChat={() => setActiveTab('chat')} />
        )}
      </div>
    );
  }
  return <Auth onLogin={handleLogin} />;
}

export default App;
