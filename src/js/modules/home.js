/* ==========================================================================
   Home Page Manager - Premium Public Homepage
   ========================================================================== */

export class HomeManager {
  constructor() {
    // No database access for public homepage
  }

  async getContent() {
    return `
      <!-- Hero Section -->
      <section class="home-hero" aria-labelledby="hero-title">
        <div class="hero-background">
          <div class="hero-gradient"></div>
          <div class="hero-pattern"></div>
          <div class="hero-glow"></div>
        </div>
        <div class="container hero-container">
          <div class="hero-content">
            <div class="hero-badge animate-slide-up">
              <span class="badge-icon">🏠</span>
              <span data-i18n="welcome_itetero">Welcome to ITETERO</span>
            </div>
            <h1 id="hero-title" class="hero-title animate-slide-up delay-1" data-i18n="family_platform">A Private Family Communication Platform</h1>
            <p class="hero-description animate-slide-up delay-2" data-i18n="hero_desc">Connect with your INTWARI, INGENZI, and ISANGE family members. Share moments, communicate securely, and stay updated on family events.</p>
            <div class="hero-actions animate-slide-up delay-3">
              <a href="#" class="btn btn-accent btn-lg" data-page="register" data-i18n="join_itetero">Join ITETERO</a>
              <a href="#" class="btn btn-outline btn-lg" data-page="login" data-i18n="sign_in">Sign In</a>
            </div>
            <div class="hero-trust animate-slide-up delay-4">
              <div class="trust-item">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="20" height="20"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg>
                <span data-i18n="secure_private">Secure & Private</span>
              </div>
              <div class="trust-item">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="20" height="20"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
                <span data-i18n="family_focused">Family Focused</span>
              </div>
              <div class="trust-item">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="20" height="20"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
                <span data-i18n="always_connected">Always Connected</span>
              </div>
            </div>
          </div>
          <div class="hero-visual animate-slide-right delay-2">
            <div class="hero-illustration">
              <svg viewBox="0 0 500 500" class="hero-svg" preserveAspectRatio="xMidYMid meet">
                <!-- Central Family Circle -->
                <circle cx="250" cy="180" r="80" fill="var(--accent-gold)" opacity="0.15"/>
                <circle cx="250" cy="180" r="68" fill="var(--accent-gold)" opacity="0.3"/>
                <circle cx="250" cy="180" r="56" fill="var(--accent-gold)"/>
                <text x="250" y="195" text-anchor="middle" fill="var(--color-black)" font-size="40" font-weight="800" font-family="Inter, sans-serif">👨‍👩‍👧‍👦</text>

                <!-- Three Subfamilies Connected -->
                <g transform="translate(250, 350)">
                  <!-- INTWARI - Top Left -->
                  <g class="subfamily-node intwari" style="transform: translate(-180px, -80px);">
                    <circle r="52" fill="var(--intwari)" opacity="0.12"/>
                    <circle r="42" fill="var(--intwari)"/>
                    <text x="0" y="10" text-anchor="middle" fill="var(--color-white)" font-size="28">⚔️</text>
                    <text x="0" y="65" text-anchor="middle" fill="var(--text-secondary)" font-size="14" font-weight="600">INTWARI</text>
                    <text x="0" y="85" text-anchor="middle" fill="var(--text-quaternary)" font-size="11">The Brave Ones</text>
                  </g>

                  <!-- INGENZI - Top Right -->
                  <g class="subfamily-node ingenzi" style="transform: translate(180px, -80px);">
                    <circle r="52" fill="var(--ingenzi)" opacity="0.12"/>
                    <circle r="42" fill="var(--ingenzi)"/>
                    <text x="0" y="10" text-anchor="middle" fill="var(--color-white)" font-size="28">💎</text>
                    <text x="0" y="65" text-anchor="middle" fill="var(--text-secondary)" font-size="14" font-weight="600">INGENZI</text>
                    <text x="0" y="85" text-anchor="middle" fill="var(--text-quaternary)" font-size="11">The Excellent Ones</text>
                  </g>

                  <!-- ISANGE - Bottom Center -->
                  <g class="subfamily-node isange" style="transform: translate(0px, 100px);">
                    <circle r="52" fill="var(--isange)" opacity="0.12"/>
                    <circle r="42" fill="var(--isange)"/>
                    <text x="0" y="10" text-anchor="middle" fill="var(--color-white)" font-size="28">🕊️</text>
                    <text x="0" y="65" text-anchor="middle" fill="var(--text-secondary)" font-size="14" font-weight="600">ISANGE</text>
                    <text x="0" y="85" text-anchor="middle" fill="var(--text-quaternary)" font-size="11">The Peaceful Ones</text>
                  </g>

                  <!-- Connecting Lines -->
                  <line x1="0" y1="-38" x2="-180" y2="-118" stroke="var(--border-primary)" stroke-width="2" stroke-dasharray="8,6" opacity="0.5"/>
                  <line x1="0" y1="-38" x2="180" y2="-118" stroke="var(--border-primary)" stroke-width="2" stroke-dasharray="8,6" opacity="0.5"/>
                  <line x1="-180" y1="-38" x2="180" y2="-38" stroke="var(--border-primary)" stroke-width="2" stroke-dasharray="8,6" opacity="0.5"/>
                  <line x1="-180" y1="-38" x2="0" y2="62" stroke="var(--border-primary)" stroke-width="2" stroke-dasharray="8,6" opacity="0.5"/>
                  <line x1="180" y1="-38" x2="0" y2="62" stroke="var(--border-primary)" stroke-width="2" stroke-dasharray="8,6" opacity="0.5"/>
                </g>

                <!-- Floating decorative elements -->
                <circle cx="100" cy="100" r="3" fill="var(--accent-gold)" opacity="0.3"/>
                <circle cx="420" cy="120" r="2" fill="var(--accent-gold)" opacity="0.4"/>
                <circle cx="80" cy="400" r="2" fill="var(--accent-gold)" opacity="0.2"/>
                <circle cx="450" cy="380" r="3" fill="var(--accent-gold)" opacity="0.3"/>
                <circle cx="250" cy="450" r="1.5" fill="var(--accent-gold)" opacity="0.4"/>
              </svg>
            </div>
          </div>
        </div>
        <div class="hero-scroll-indicator">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="24" height="24"><polyline points="6 9 12 15 18 9"></polyline></svg>
        </div>
      </section>

      <!-- Features Section -->
      <section class="section features-section" aria-labelledby="features-title">
        <div class="container">
          <div class="section-header text-center">
            <h2 id="features-title" class="section-title" data-i18n="why_itetero">Why Choose ITETERO?</h2>
            <p class="section-subtitle" data-i18n="why_itetero_desc">Built for families who value connection, privacy, and heritage</p>
          </div>
          <div class="grid grid-auto features-grid">
            <article class="feature-card card card-elevated card-interactive animate-slide-up">
              <div class="feature-icon" style="background: var(--accent-gold-bg); color: var(--accent-gold);">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="28" height="28"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>
              </div>
              <h3 class="feature-title" data-i18n="secure_messaging">Secure Messaging</h3>
              <p class="feature-description" data-i18n="secure_messaging_desc">End-to-end encrypted chats for whole family, subfamilies, and private conversations</p>
            </article>
            <article class="feature-card card card-elevated card-interactive animate-slide-up delay-1">
              <div class="feature-icon" style="background: var(--intwari-bg); color: var(--intwari-light);">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="28" height="28"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
              </div>
              <h3 class="feature-title" data-i18n="family_directory">Family Directory</h3>
              <p class="feature-description" data-i18n="family_directory_desc">Complete member directory with roles, subfamilies, and contact information</p>
            </article>
            <article class="feature-card card card-elevated card-interactive animate-slide-up delay-2">
              <div class="feature-icon" style="background: var(--ingenzi-bg); color: var(--ingenzi-light);">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="28" height="28"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
              </div>
              <h3 class="feature-title" data-i18n="event_management">Event Management</h3>
              <p class="feature-description" data-i18n="event_management_desc">Create, manage, and RSVP to family events with automatic reminders</p>
            </article>
            <article class="feature-card card card-elevated card-interactive animate-slide-up delay-3">
              <div class="feature-icon" style="background: var(--isange-bg); color: var(--isange-light);">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="28" height="28"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><polyline points="21 15 16 10 5 21"></polyline></svg>
              </div>
              <h3 class="feature-title" data-i18n="photo_gallery">Photo Gallery</h3>
              <p class="feature-description" data-i18n="photo_gallery_desc">Organize memories in albums with comments, likes, and subfamily sharing</p>
            </article>
            <article class="feature-card card card-elevated card-interactive animate-slide-up delay-4">
              <div class="feature-icon" style="background: var(--accent-gold-bg); color: var(--accent-gold);">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="28" height="28"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"></path><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"></path></svg>
              </div>
              <h3 class="feature-title" data-i18n="announcements">Announcements</h3>
              <p class="feature-description" data-i18n="announcements_desc">Official communications with audience targeting and pinning</p>
            </article>
            <article class="feature-card card card-elevated card-interactive animate-slide-up delay-5">
              <div class="feature-icon" style="background: var(--bg-tertiary); color: var(--text-tertiary);">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="28" height="28"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>
              </div>
              <h3 class="feature-title" data-i18n="about_heritage">Heritage & About</h3>
              <p class="feature-description" data-i18n="about_heritage_desc">Preserve family history, values, and mission for future generations</p>
            </article>
          </div>
        </div>
      </section>

      <!-- Subfamilies Showcase -->
      <section class="section subfamilies-showcase" aria-labelledby="subfamilies-showcase-title" style="background: var(--bg-secondary);">
        <div class="container">
          <div class="section-header text-center">
            <h2 id="subfamilies-showcase-title" class="section-title" data-i18n="our_subfamilies">Our Three Subfamilies</h2>
            <p class="section-subtitle" data-i18n="three_families_one">Three families, one community</p>
          </div>
          <div class="grid grid-3 subfamilies-showcase-grid">
            ${this.renderSubfamilyShowcaseCards()}
          </div>
        </div>
      </section>

      <!-- Mission Vision Values -->
      <section class="section mvv-section" aria-labelledby="mvv-title">
        <div class="container">
          <div class="section-header text-center">
            <h2 id="mvv-title" class="section-title" data-i18n="mission_vision_values">Mission, Vision & Values</h2>
          </div>
          <div class="grid grid-3 mvv-grid">
            <article class="mvv-card card card-elevated animate-slide-up">
              <div class="mvv-icon" style="background: var(--accent-gold-bg); color: var(--accent-gold);">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="32" height="32"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>
              </div>
              <h3 data-i18n="mission">Mission</h3>
              <p id="mission-text">To strengthen family bonds, preserve our heritage, and foster communication among all ITETERO members across generations.</p>
            </article>
            <article class="mvv-card card card-elevated animate-slide-up delay-1">
              <div class="mvv-icon" style="background: var(--intwari-bg); color: var(--intwari-light);">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="32" height="32"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>
              </div>
              <h3 data-i18n="vision">Vision</h3>
              <p id="vision-text">A connected, informed, and united AERG family where every member feels valued, heard, and part of our shared legacy.</p>
            </article>
            <article class="mvv-card card card-elevated animate-slide-up delay-2">
              <div class="mvv-icon" style="background: var(--isange-bg); color: var(--isange-light);">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="32" height="32"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>
              </div>
              <h3 data-i18n="core_values">Core Values</h3>
              <ul class="values-list" id="values-list">
                <li><strong data-i18n="unity">Unity:</strong> <span data-i18n="unity_desc">Together we are stronger</span></li>
                <li><strong data-i18n="respect">Respect:</strong> <span data-i18n="respect_desc">Honoring each voice and perspective</span></li>
                <li><strong data-i18n="heritage">Heritage:</strong> <span data-i18n="heritage_desc">Preserving our shared history</span></li>
                <li><strong data-i18n="communication">Communication:</strong> <span data-i18n="communication_desc">Open and honest dialogue</span></li>
                <li><strong data-i18n="support">Support:</strong> <span data-i18n="support_desc">Standing together in all seasons</span></li>
              </ul>
            </article>
          </div>
        </div>
      </section>

      <!-- CTA Section -->
      <section class="section cta-section" style="background: var(--bg-secondary);">
        <div class="container">
          <div class="cta-card card card-elevated" style="background: linear-gradient(135deg, var(--bg-card) 0%, var(--bg-tertiary) 100%); border: 1px solid var(--accent-gold-border);">
            <div class="cta-content">
              <h2 class="cta-title" data-i18n="ready_to_join">Ready to Join Your Family?</h2>
              <p class="cta-description" data-i18n="cta_desc">Connect with INTWARI, INGENZI, and ISANGE family members today. Request an invitation code from a family member to get started.</p>
              <div class="cta-actions">
                <a href="#" class="btn btn-accent btn-lg" data-page="register" data-i18n="join_now">Join ITETERO Now</a>
                <a href="#" class="btn btn-outline btn-lg" data-page="login" data-i18n="sign_in">Sign In</a>
              </div>
            </div>
            <div class="cta-visual">
              <svg viewBox="0 0 300 300" preserveAspectRatio="none">
                <circle cx="150" cy="150" r="120" fill="var(--accent-gold)" opacity="0.08"/>
                <circle cx="150" cy="150" r="90" fill="var(--accent-gold)" opacity="0.15"/>
                <circle cx="150" cy="150" r="60" fill="var(--accent-gold)" opacity="0.3"/>
                <text x="150" y="160" text-anchor="middle" fill="var(--accent-gold)" font-size="60" font-weight="800" font-family="Inter, sans-serif">🏠</text>
              </svg>
            </div>
          </div>
        </div>
      </section>

      <!-- Contact Section -->
      <section class="section contact-section" aria-labelledby="contact-title">
        <div class="container">
          <div class="section-header text-center">
            <h2 id="contact-title" class="section-title" data-i18n="contact_us">Contact Us</h2>
            <p class="section-subtitle" data-i18n="contact_desc">Have questions? We'd love to hear from you</p>
          </div>
          <div class="contact-grid">
            <div class="contact-info card card-elevated">
              <h3>ITETERO - AERG Family Connection</h3>
              <p data-i18n="contact_intro">Connecting INTWARI, INGENZI, and ISANGE families worldwide</p>
              <div class="contact-details">
                <div class="contact-item">
                  <div class="contact-icon" style="background: var(--accent-gold-bg); color: var(--accent-gold);">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="20" height="20"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path><polyline points="22,6 12,13 2,6"></polyline></svg>
                  </div>
                  <div>
                    <span class="contact-label" data-i18n="email">Email</span>
                    <a href="mailto:itetero@aerg.org" class="contact-value">itetero@aerg.org</a>
                  </div>
                </div>
                <div class="contact-item">
                  <div class="contact-icon" style="background: var(--intwari-bg); color: var(--intwari-light);">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="20" height="20"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path></svg>
                  </div>
                  <div>
                    <span class="contact-label" data-i18n="phone">Phone</span>
                    <a href="tel:+250xxxxxxxxx" class="contact-value">+250 xxx xxx xxx</a>
                  </div>
                </div>
                <div class="contact-item">
                  <div class="contact-icon" style="background: var(--isange-bg); color: var(--isange-light);">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="20" height="20"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>
                  </div>
                  <div>
                    <span class="contact-label" data-i18n="location">Location</span>
                    <span class="contact-value" data-i18n="worldwide">Worldwide</span>
                  </div>
                </div>
              </div>
            </div>
            <form class="contact-form card card-elevated" id="contact-form">
              <div class="form-group">
                <label for="contact-name" data-i18n="full_name">Full Name *</label>
                <input type="text" id="contact-name" name="name" required class="form-input" placeholder="Your name">
              </div>
              <div class="form-group">
                <label for="contact-email" data-i18n="email">Email *</label>
                <input type="email" id="contact-email" name="email" required class="form-input" placeholder="your@email.com">
              </div>
              <div class="form-group">
                <label for="contact-subject" data-i18n="subject">Subject *</label>
                <input type="text" id="contact-subject" name="subject" required class="form-input" placeholder="How can we help?">
              </div>
              <div class="form-group">
                <label for="contact-message" data-i18n="message">Message *</label>
                <textarea id="contact-message" name="message" rows="5" required class="form-input" placeholder="Your message..."></textarea>
              </div>
              <button type="submit" class="btn btn-accent btn-full btn-lg" data-i18n="send_message">Send Message</button>
            </form>
          </div>
        </div>
      </section>

      <footer class="site-footer">
        <div class="container">
          <div class="footer-content">
            <div class="footer-brand">
              <svg viewBox="0 0 60 60" class="logo-icon" width="48" height="48"><circle cx="30" cy="30" r="28" fill="var(--accent-gold)" /><path d="M30 12 C40 12 48 20 48 30 C48 40 40 48 30 48 C20 48 12 40 12 30 C12 20 20 12 30 12 Z" fill="var(--color-black)" /><path d="M20 30 L27 37 L40 24" stroke="var(--accent-gold)" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round" /></svg>
              <span class="brand-name">ITETERO</span>
            </div>
            <p class="footer-text" data-i18n="footer_text">&copy; 2025 ITETERO - AERG Family Connection. All rights reserved.</p>
          </div>
        </div>
      </footer>
    `;
  }

  renderSubfamilyShowcaseCards() {
    const subfamilies = [
      { id: 'intwari', name: 'INTWARI', desc: 'The Brave Ones', icon: '⚔️', color: 'intwari', motto: 'Courage in unity, strength in family' },
      { id: 'ingenzi', name: 'INGENZI', desc: 'The Excellent Ones', icon: '💎', color: 'ingenzi', motto: 'Excellence through dedication' },
      { id: 'isange', name: 'ISANGE', desc: 'The Peaceful Ones', icon: '🕊️', color: 'isange', motto: 'Harmony in every connection' }
    ];

    return subfamilies.map((sf, index) => `
      <article class="subfamily-showcase-card card card-elevated card-interactive animate-slide-up delay-${index}" style="--subfamily-color: var(--${sf.color});">
        <div class="subfamily-showcase-header">
          <div class="subfamily-showcase-icon" style="background: var(--${sf.color});">${sf.icon}</div>
          <div class="subfamily-showcase-badge" style="background: var(--${sf.color}-bg); color: var(--${sf.color}-light); border-color: var(--${sf.color}-border);">
            ${sf.name}
          </div>
        </div>
        <h3 class="subfamily-showcase-name">${sf.desc}</h3>
        <p class="subfamily-showcase-motto">"${sf.motto}"</p>
        <div class="subfamily-showcase-features">
          <span class="showcase-feature"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14"><polyline points="20 6 9 17 4 12"></polyline></svg><span data-i18n="private_chats">Private Chats</span></span>
          <span class="showcase-feature"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14"><polyline points="20 6 9 17 4 12"></polyline></svg><span data-i18n="shared_events">Shared Events</span></span>
          <span class="showcase-feature"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14"><polyline points="20 6 9 17 4 12"></polyline></svg><span data-i18n="photo_albums">Photo Albums</span></span>
        </div>
      </article>
    `).join('');
  }

  renderSubfamilyQuickCards() {
    // This is used by dashboard, not needed here
    return '';
  }

  onPageLoad() {
    // Load static subfamilies for the showcase section
    this.loadStaticSubfamilies();

    // Re-attach listeners for dynamically loaded content
    document.querySelectorAll('[data-page]').forEach(el => {
      el.addEventListener('click', (e) => {
        e.preventDefault();
        const page = e.currentTarget.dataset.page;
        window.App?.managers.navigation?.navigate(page);
      });
    });

    // Contact form submission
    document.getElementById('contact-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      window.App?.managers.toast?.success('Message sent successfully! We\'ll get back to you soon.');
      e.target.reset();
    });

    // Smooth scroll for hero scroll indicator
    document.querySelector('.hero-scroll-indicator')?.addEventListener('click', () => {
      document.querySelector('.features-section')?.scrollIntoView({ behavior: 'smooth' });
    });

    // Parallax effect for hero
    this.initHeroParallax();
  }

  initHeroParallax() {
    const hero = document.querySelector('.home-hero');
    const visual = document.querySelector('.hero-visual');
    if (!hero || !visual) return;

    let ticking = false;
    const handleScroll = () => {
      if (!ticking) {
        requestAnimationFrame(() => {
          const scrollY = window.scrollY;
          const heroHeight = hero.offsetHeight;
          if (scrollY < heroHeight) {
            visual.style.transform = `translateY(${scrollY * 0.3}px)`;
          }
          ticking = false;
        });
        ticking = true;
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
  }

  loadStaticSubfamilies() {
    // Already rendered in template
  }

  cleanup() {
    // No subscriptions to clean up
  }
}