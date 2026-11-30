import { useState } from 'react';
import { useScrollReveal } from '../hooks/useScrollReveal';
import { usePortfolio, resolveAsset, resolveCvUrl } from '../context/PortfolioContext';

function CapIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 4 2 9l10 5 10-5-10-5Z" />
      <path d="M6 11.5V16c0 1.7 2.7 3 6 3s6-1.3 6-3v-4.5" />
      <path d="M22 9v5" />
    </svg>
  );
}

function CodeIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m16 18 6-6-6-6" />
      <path d="m8 6-6 6 6 6" />
    </svg>
  );
}

function HeartIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
    </svg>
  );
}

export default function About() {
  const { ref, visible } = useScrollReveal();
  const { profile, education, skills, interests } = usePortfolio();
  const [downloading, setDownloading] = useState(false);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, active: false });

  const handleVisualMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: Number((-y * 14).toFixed(2)),
      ry: Number((x * 16).toFixed(2)),
      active: true,
    });
  };

  const handleVisualLeave = () => {
    setTilt({ rx: 0, ry: 0, active: false });
  };

  const handleDownloadCv = async (e) => {
    e.preventDefault();
    if (downloading) return;

    const href = resolveCvUrl(profile.cvUrl);
    const fileName = profile.cvName || 'CV_Indah_Amiati.pdf';
    setDownloading(true);

    try {
      const res = await fetch(href, { credentials: 'omit', redirect: 'follow' });
      const contentType = res.headers.get('content-type') || '';
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      if (!contentType.includes('pdf')) throw new Error(`Bukan PDF: ${contentType}`);

      const blob = await res.blob();
      if (!blob.size) throw new Error('File kosong');

      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (err) {
      console.warn('Unduh via fetch gagal, buka link unduhan langsung:', err);
      window.location.href = href;
    } finally {
      setDownloading(false);
    }
  };

  return (
    <section
      id="about"
      ref={ref}
      className={`reveal${visible ? ' visible' : ''}`}
    >
      <div className="about-top">
        <div className="about-intro">
          <div className="about-eyebrow">
            <span className="about-label">About Me</span>
          </div>

          <h2 className="about-name">
            <span className="about-hi">Hi, I&rsquo;m</span>
            <span className="about-full">
              {profile.name || 'Indah Amiati'}
              <svg className="about-heart" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
              </svg>
            </span>
          </h2>

          <div className="about-role-row">
            <p className="about-role">{profile.role || 'Informatics Student | Frontend Developer'}</p>
            <a
              href={resolveCvUrl(profile.cvUrl)}
              download={profile.cvName || 'CV_Indah_Amiati.pdf'}
              className="about-cv-btn"
              title="Unduh CV"
              onClick={handleDownloadCv}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="7 10 12 15 17 10" />
                <line x1="12" y1="15" x2="12" y2="3" />
              </svg>
              <span>{downloading ? 'Mengunduh…' : 'Unduh CV'}</span>
            </a>
          </div>

          <div className="about-bio">
            <p>{profile.bio}</p>
          </div>
        </div>

        <div
          className={`about-visual protected-photo-wrap${tilt.active ? ' is-tilting' : ''}`}
          onContextMenu={(e) => e.preventDefault()}
          onMouseMove={handleVisualMove}
          onMouseLeave={handleVisualLeave}
          style={{
            '--tilt-rx': `${tilt.rx}deg`,
            '--tilt-ry': `${tilt.ry}deg`,
          }}
        >
          <div className="about-visual-motion">
            <img
              src={resolveAsset(profile.aboutVisual || '/photo/properti.png')}
              alt=""
              className="protected-photo"
              draggable="false"
              onContextMenu={(e) => e.preventDefault()}
            />
          </div>
          <div
            className="protected-photo-shield"
            onContextMenu={(e) => e.preventDefault()}
            aria-hidden="true"
          />
        </div>
      </div>

      <div className="about-cards">
        <div className="about-card" style={{ '--card-i': 0 }}>
          <div className="about-card-head">
            <CapIcon />
            <span className="about-card-divider" />
            <h3>Education</h3>
          </div>
          <div className="edu-list">
            {education && education.length > 0 ? (
              education.map((item) => (
                <div key={item.id || item.school} className="edu-item">
                  <p className="edu-school">{item.school}</p>
                  <p className="edu-meta">{item.meta}</p>
                </div>
              ))
            ) : (
              <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Belum ada data pendidikan.</p>
            )}
          </div>
        </div>

        <div className="about-card" style={{ '--card-i': 1 }}>
          <div className="about-card-head">
            <CodeIcon />
            <span className="about-card-divider" />
            <h3>Skills</h3>
          </div>
          <div className="about-pills">
            {skills && skills.map((tag, idx) => (
              <span key={tag} className="about-pill" style={{ '--pill-i': idx }}>{tag}</span>
            ))}
          </div>
        </div>

        <div className="about-card" style={{ '--card-i': 2 }}>
          <div className="about-card-head">
            <HeartIcon />
            <span className="about-card-divider" />
            <h3>Interests</h3>
          </div>
          <div className="interest-list">
            {interests && interests.map((item, idx) => (
              <span key={item} className="interest-item" style={{ '--interest-i': idx }}>
                <span className="interest-dot" />
                {item}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

