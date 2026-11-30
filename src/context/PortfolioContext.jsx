import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { PROJECTS as DEFAULT_PROJECTS } from '../data/projects';

const STORAGE_KEY = 'INDAH_PORTFOLIO_DATA_V1';
const API_URL_KEY = 'INDAH_PORTFOLIO_API_URL_V1';

// Lokal memakai PHP API di localhost. Di Vercel, VITE_API_URL dapat diisi
// dengan URL API PHP yang di-host terpisah agar data admin juga tampil publik.
export const DEFAULT_API_URL = import.meta.env.VITE_API_URL || 'http://localhost/api';

const BASE_PATH = import.meta.env.BASE_URL.replace(/\/$/, '');

const isLocalHost = () =>
  typeof window !== 'undefined' &&
  ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);

const stripBasePath = (path) => {
  if (!path || typeof path !== 'string') return path;
  if (BASE_PATH && path.startsWith(`${BASE_PATH}/`)) {
    return path.slice(BASE_PATH.length);
  }
  return path;
};

export const resolveAsset = (path) => {
  if (!path) return '';
  if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('data:')) {
    return path;
  }
  // Hapus prefix ganda jika sudah mengandung BASE_PATH
  const clean = path.startsWith('/') ? path : `/${path}`;
  if (BASE_PATH && clean.startsWith(`${BASE_PATH}/`)) {
    return clean;
  }
  return `${BASE_PATH}${clean}`;
};

// Link Google Docs CV (otomatis diekspor sebagai PDF saat tombol Unduh CV ditekan)
export const GOOGLE_DOCS_CV_URL =
  'https://docs.google.com/document/d/1q_8eGUC5Bd0PJHUHUurAro4ZflW3Kz7X28egK89feTQ/export?format=pdf';

// Ubah link Google Docs (view/edit) menjadi link ekspor PDF
export const toGoogleDocsPdfUrl = (url) => {
  if (!url) return '';
  const trimmed = url.trim();
  if (!trimmed.includes('docs.google.com')) return trimmed;
  const docId = trimmed.match(/\/document\/d\/([A-Za-z0-9_-]+)/);
  if (docId) {
    return `https://docs.google.com/document/d/${docId[1]}/export?format=pdf`;
  }
  return trimmed;
};

// Selalu kembalikan link unduh CV yang valid (Google Docs -> PDF)
// Path lokal seperti /cv.pdf atau http://localhost diabaikan agar pengunjung
// tetap mendapat PDF dari Google Docs.
export const resolveCvUrl = (url) => {
  const cv = (url || '').trim();
  if (cv.includes('docs.google.com')) return toGoogleDocsPdfUrl(cv);
  if (/^https:\/\//i.test(cv)) return cv;
  return GOOGLE_DOCS_CV_URL;
};

export const INITIAL_PORTFOLIO_DATA = {
  profile: {
    name: 'Indah Amiati',
    marqueeName: 'INDAH AMIATI',
    role: 'Informatics Student | Frontend Developer',
    bio: 'Saya adalah mahasiswa Informatika UTDI yang berfokus pada Frontend Development. Saya tertarik membangun antarmuka web yang responsif, fungsional, dan mudah digunakan dengan desain yang sederhana serta berpusat pada pengguna. Saya senang mempelajari teknologi baru, mengembangkan keterampilan, dan berkolaborasi dalam tim untuk menciptakan pengalaman web yang menarik dan bermanfaat.',
    photo: resolveAsset('/photo/indah2.png'),
    aboutVisual: resolveAsset('/photo/properti.png'),
    cvUrl: resolveCvUrl(),
    cvName: 'CV_Indah_Amiati.pdf',
  },
  education: [
    {
      id: 'edu-1',
      school: 'Universitas Teknologi Digital Indonesia (UTDI)',
      meta: 'Informatics | 2024 – Present',
    },
    {
      id: 'edu-2',
      school: 'SMA Negeri 3 Buru',
      meta: 'Natural Science | 2021 – 2024',
    },
  ],
  skills: [
    'HTML',
    'CSS',
    'JavaScript',
    'MySQL',
    'MariaDB',
    'VS Code',
    'Git & GitHub',
    'Word',
    'Excel',
    'PowerPoint',
    'Canva',
  ],
  interests: ['Singing', 'Exploring Calm Places', 'Good Food', 'Avocado Juice'],
  projects: DEFAULT_PROJECTS.map((proj, idx) => ({
    ...proj,
    id: proj.id || `proj-${idx + 1}`,
    images: (proj.images || []).map(img => resolveAsset(img)),
  })),
  contact: {
    email: 'indahamiati85@gmail.com',
    phone: '+62 812-3456-7890',
    location: 'Bandung, Jawa Barat, ID',
    locationMapUrl: 'https://maps.google.com/?q=Bandung',
  },
};

const PortfolioContext = createContext(null);

const normalizePortfolioData = (raw = {}) => {
  const savedProfile = raw.profile || {};
  return {
    ...INITIAL_PORTFOLIO_DATA,
    ...raw,
    profile: {
      ...INITIAL_PORTFOLIO_DATA.profile,
      ...savedProfile,
      photo: resolveAsset(savedProfile.photo || '/photo/indah2.png'),
      aboutVisual: resolveAsset(savedProfile.aboutVisual || '/photo/properti.png'),
      cvUrl: resolveCvUrl(savedProfile.cvUrl),
    },
    contact: { ...INITIAL_PORTFOLIO_DATA.contact, ...(raw.contact || {}) },
    projects: (Array.isArray(raw.projects) ? raw.projects : INITIAL_PORTFOLIO_DATA.projects).map((p) => ({
      ...p,
      images: (p.images || []).map((img) => resolveAsset(img)),
    })),
    skills: Array.isArray(raw.skills) ? raw.skills : INITIAL_PORTFOLIO_DATA.skills,
    interests: Array.isArray(raw.interests) ? raw.interests : INITIAL_PORTFOLIO_DATA.interests,
    education: Array.isArray(raw.education) ? raw.education : INITIAL_PORTFOLIO_DATA.education,
  };
};

const toPortableSnapshot = (raw) => ({
  ...raw,
  profile: {
    ...raw.profile,
    photo: stripBasePath(raw.profile?.photo || '/photo/indah2.png'),
    aboutVisual: stripBasePath(raw.profile?.aboutVisual || '/photo/properti.png'),
    cvUrl: resolveCvUrl(raw.profile?.cvUrl),
  },
  projects: (raw.projects || []).map((p) => ({
    ...p,
    images: (p.images || []).map((img) => stripBasePath(img)),
  })),
});

export function PortfolioProvider({ children }) {
  const [apiUrl, setApiUrlState] = useState(() => {
    return localStorage.getItem(API_URL_KEY) || DEFAULT_API_URL;
  });

  const [dbConnected, setDbConnected] = useState(false);

  const [data, setData] = useState(() => {
    // Pengunjung public selalu membaca portfolio-data.json terbaru, bukan cache localStorage lama.
    if (!isLocalHost()) {
      return INITIAL_PORTFOLIO_DATA;
    }
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        return normalizePortfolioData(JSON.parse(saved));
      }
    } catch (err) {
      console.warn('Failed to parse portfolio data from storage:', err);
    }
    return INITIAL_PORTFOLIO_DATA;
  });

  const dataRef = useRef(data);
  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  const syncPublicSnapshot = useCallback(async (snapshotData = dataRef.current) => {
    if (!import.meta.env.DEV || !isLocalHost()) return false;
    try {
      const res = await fetch('/__sync-public-data', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(toPortableSnapshot(snapshotData)),
      });
      return res.ok;
    } catch {
      return false;
    }
  }, []);

  const publishToPublic = useCallback(async () => {
    if (!import.meta.env.DEV || !isLocalHost()) {
      return { status: 'error', message: 'Publikasi hanya tersedia di mode development lokal.' };
    }
    try {
      const res = await fetch('/__publish-public', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(toPortableSnapshot(dataRef.current)),
      });
      return await res.json();
    } catch (err) {
      return { status: 'error', message: err.message || 'Gagal menerbitkan ke link public.' };
    }
  }, []);

  const applyAndSyncData = useCallback((updater, { syncPublic = true } = {}) => {
    setData((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      dataRef.current = next;
      if (isLocalHost()) {
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        } catch (err) {
          console.error('Failed to save portfolio data to storage:', err);
        }
        if (syncPublic && import.meta.env.DEV) {
          syncPublicSnapshot(next);
        }
      }
      return next;
    });
  }, [syncPublicSnapshot]);

  // Sinkronkan perubahan jika admin dan halaman utama dibuka di tab lokal berbeda.
  useEffect(() => {
    if (!isLocalHost()) return;
    const syncLocalChanges = (event) => {
      if (event.key !== STORAGE_KEY || !event.newValue) return;
      try {
        const updated = normalizePortfolioData(JSON.parse(event.newValue));
        dataRef.current = updated;
        setData(updated);
      } catch {
        // Ignore invalid data from browser storage.
      }
    };

    window.addEventListener('storage', syncLocalChanges);
    return () => window.removeEventListener('storage', syncLocalChanges);
  }, []);

  // Muat snapshot publik (public/portfolio-data.json) untuk semua pengunjung & tab baru.
  const fetchPublicSnapshot = useCallback(async () => {
    try {
      const res = await fetch(`${BASE_PATH}/portfolio-data.json?t=${Date.now()}`, {
        cache: 'no-store',
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) return false;
      const json = await res.json();
      if (json && typeof json === 'object' && json.profile) {
        const normalized = normalizePortfolioData(json);
        dataRef.current = normalized;
        setData(normalized);
        return true;
      }
    } catch {
      // Fallback ke INITIAL_PORTFOLIO_DATA
    }
    return false;
  }, []);

  // Fetch initial data from PHP MySQL backend if available
  const fetchFromDatabase = useCallback(async (customUrl) => {
    const base = (customUrl || apiUrl).replace(/\/$/, '');
    // Di domain public, jangan memanggil http://localhost/api yang tidak dapat dijangkau pengunjung.
    if (!isLocalHost() && /^https?:\/\/(localhost|127\.0\.0\.1)/i.test(base)) {
      setDbConnected(false);
      return false;
    }
    try {
      const res = await fetch(`${base}/get_data.php`, {
        method: 'GET',
        headers: { 'Accept': 'application/json' },
      });
      if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
      const json = await res.json();
      if (json.status === 'success' && json.data) {
        setDbConnected(true);
        const dbProfile = json.data.profile || {};
        applyAndSyncData((prev) => ({
          ...prev,
          profile: {
            ...prev.profile,
            ...dbProfile,
            photo: resolveAsset(dbProfile.photo || prev.profile.photo),
            aboutVisual: resolveAsset(dbProfile.aboutVisual || prev.profile.aboutVisual),
            cvUrl: resolveCvUrl(dbProfile.cvUrl || prev.profile.cvUrl),
          },
          education: Array.isArray(json.data.education) ? json.data.education : prev.education,
          skills: Array.isArray(json.data.skills) ? json.data.skills : prev.skills,
          interests: Array.isArray(json.data.interests) ? json.data.interests : prev.interests,
          projects: Array.isArray(json.data.projects)
            ? json.data.projects.map((p) => ({
                ...p,
                images: (p.images || []).map((img) => resolveAsset(img)),
              }))
            : prev.projects,
          contact: { ...prev.contact, ...(json.data.contact || {}) },
        }));
        return true;
      }
    } catch {
      // Graceful offline fallback
      setDbConnected(false);
      return false;
    }
  }, [apiUrl, applyAndSyncData]);

  useEffect(() => {
    const init = async () => {
      if (!isLocalHost()) {
        await fetchPublicSnapshot();
        await fetchFromDatabase();
        return;
      }
      const hasLocalDraft = Boolean(localStorage.getItem(STORAGE_KEY));
      if (!hasLocalDraft) {
        await fetchPublicSnapshot();
      }
      await fetchFromDatabase();
    };
    init();
  }, [fetchPublicSnapshot, fetchFromDatabase]);

  const setApiUrl = (newUrl) => {
    const clean = newUrl.trim();
    localStorage.setItem(API_URL_KEY, clean);
    setApiUrlState(clean);
    fetchFromDatabase(clean);
  };

  const updateProfile = async (newProfileFields) => {
    applyAndSyncData((prev) => ({
      ...prev,
      profile: { ...prev.profile, ...newProfileFields },
    }));

    // Sync to MySQL API
    try {
      await fetch(`${apiUrl.replace(/\/$/, '')}/save_profile.php`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newProfileFields),
      });
    } catch (err) {
      console.warn('API sync failed, saved locally:', err);
    }
  };

  const syncCollection = async (action, payload) => {
    try {
      const response = await fetch(`${apiUrl.replace(/\/$/, '')}/skills_edu.php`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...payload }),
      });
      if (!response.ok) throw new Error('Database tidak merespons.');
      return await response.json();
    } catch (err) {
      console.warn('API sync failed, saved locally:', err);
      return { status: 'local' };
    }
  };

  const updateEducation = async (educationList) => {
    applyAndSyncData((prev) => ({
      ...prev,
      education: educationList,
    }));
    return syncCollection('sync_education', { education: educationList });
  };

  const updateSkills = async (skillsList) => {
    applyAndSyncData((prev) => ({
      ...prev,
      skills: skillsList,
    }));
    return syncCollection('sync_skills', { skills: skillsList });
  };

  const updateInterests = async (interestsList) => {
    applyAndSyncData((prev) => ({
      ...prev,
      interests: interestsList,
    }));
    return syncCollection('sync_interests', { interests: interestsList });
  };

  const addProject = async (project) => {
    const tempId = project.id || `proj-${Date.now()}`;
    const newProject = {
      ...project,
      id: tempId,
      tags: Array.isArray(project.tags)
        ? project.tags
        : typeof project.tags === 'string'
        ? project.tags.split(',').map((t) => t.trim()).filter(Boolean)
        : [],
      images: Array.isArray(project.images) ? project.images : project.images ? [project.images] : [],
    };

    applyAndSyncData((prev) => ({
      ...prev,
      projects: [newProject, ...prev.projects],
    }));

    // Sync to MySQL API
    try {
      const res = await fetch(`${apiUrl.replace(/\/$/, '')}/projects.php`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newProject),
      });
      const resData = await res.json();
      if (resData.status === 'success' && resData.id) {
        applyAndSyncData((prev) => ({
          ...prev,
          projects: prev.projects.map((p) =>
            p.id === tempId ? { ...p, id: resData.id, db_id: resData.db_id } : p
          ),
        }));
      }
    } catch (err) {
      console.warn('API sync failed, saved locally:', err);
    }
  };

  const updateProject = async (projectId, updatedFields) => {
    const formattedTags = Array.isArray(updatedFields.tags)
      ? updatedFields.tags
      : typeof updatedFields.tags === 'string'
      ? updatedFields.tags.split(',').map((t) => t.trim()).filter(Boolean)
      : undefined;

    const formattedImages = Array.isArray(updatedFields.images)
      ? updatedFields.images
      : updatedFields.images
      ? [updatedFields.images]
      : undefined;

    const mergedFields = {
      ...updatedFields,
      ...(formattedTags ? { tags: formattedTags } : {}),
      ...(formattedImages ? { images: formattedImages } : {}),
    };

    applyAndSyncData((prev) => ({
      ...prev,
      projects: prev.projects.map((p) => {
        if (p.id === projectId || p.title === projectId) {
          return { ...p, ...mergedFields };
        }
        return p;
      }),
    }));

    // Keep the browser copy for immediate preview and sync the same edit to MySQL.
    try {
      const response = await fetch(`${apiUrl.replace(/\/$/, '')}/projects.php`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...mergedFields, id: projectId }),
      });
      const result = await response.json();
      if (!response.ok || result.status !== 'success') {
        return { saved: false, localOnly: true, message: result.message || 'Database menolak perubahan.' };
      }
      return { saved: true, localOnly: false };
    } catch (err) {
      console.warn('API sync failed, saved locally:', err);
      return { saved: false, localOnly: true, message: 'Server database tidak dapat dijangkau.' };
    }
  };

  const deleteProject = async (projectId) => {
    applyAndSyncData((prev) => ({
      ...prev,
      projects: prev.projects.filter((p) => p.id !== projectId && p.title !== projectId),
    }));

    // Sync to MySQL API
    try {
      await fetch(`${apiUrl.replace(/\/$/, '')}/projects.php?id=${encodeURIComponent(projectId)}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: projectId }),
      });
    } catch (err) {
      console.warn('API sync failed, deleted locally:', err);
    }
  };

  const saveAllProjects = async (projectsList = dataRef.current.projects) => {
    applyAndSyncData((prev) => ({
      ...prev,
      projects: projectsList,
    }));

    try {
      const response = await fetch(`${apiUrl.replace(/\/$/, '')}/projects.php`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'sync_all', projects: projectsList }),
      });
      const result = await response.json();
      if (!response.ok || result.status !== 'success') {
        return { saved: false, localOnly: true, message: result.message || 'Database menolak perubahan.' };
      }
      if (Array.isArray(result.projects)) {
        applyAndSyncData((prev) => ({
          ...prev,
          projects: result.projects.map((p) => ({
            ...p,
            images: (p.images || []).map((img) => resolveAsset(img)),
          })),
        }));
      }
      return { saved: true, localOnly: false };
    } catch (err) {
      console.warn('API sync failed, saved locally:', err);
      return { saved: false, localOnly: true, message: 'Server database tidak dapat dijangkau.' };
    }
  };

  const updateContact = async (newContactFields) => {
    applyAndSyncData((prev) => ({
      ...prev,
      contact: { ...prev.contact, ...newContactFields },
    }));

    // Sync to MySQL API
    try {
      await fetch(`${apiUrl.replace(/\/$/, '')}/save_contact.php`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newContactFields),
      });
    } catch (err) {
      console.warn('API sync failed, saved locally:', err);
    }
  };

  const resetToDefaults = () => {
    applyAndSyncData(INITIAL_PORTFOLIO_DATA);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  const importData = (importedData) => {
    if (!importedData || typeof importedData !== 'object') return false;
    const normalized = normalizePortfolioData(importedData);
    applyAndSyncData(normalized);
    return true;
  };

  return (
    <PortfolioContext.Provider
      value={{
        data,
        profile: data.profile,
        education: data.education,
        skills: data.skills,
        interests: data.interests,
        projects: data.projects,
        contact: data.contact,
        apiUrl,
        setApiUrl,
        dbConnected,
        fetchFromDatabase,
        syncPublicSnapshot,
        publishToPublic,
        updateProfile,
        updateEducation,
        updateSkills,
        updateInterests,
        addProject,
        updateProject,
        deleteProject,
        saveAllProjects,
        updateContact,
        resetToDefaults,
        importData,
      }}
    >
      {children}
    </PortfolioContext.Provider>
  );
}

export function usePortfolio() {
  const context = useContext(PortfolioContext);
  if (!context) {
    throw new Error('usePortfolio must be used within a PortfolioProvider');
  }
  return context;
}


