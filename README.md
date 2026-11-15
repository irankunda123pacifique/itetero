# ITETERO - AERG Family Connection & Communication System

A modern, responsive Progressive Web App (PWA) for connecting INTWARI, INGENZI, and ISANGE families under the AERG association.

## Features

- **Authentication**: Email/password registration with admin approval workflow
- **Real-time Chat**: 4 chat types (Whole Family, Subfamily, Private, Committee)
- **Dashboard**: Personalized member dashboard with stats and quick actions
- **Gallery**: Photo/video albums with comments and reactions
- **Events**: Event management with attendance tracking
- **Announcements**: Targeted announcements with audience selection
- **About**: Editable content for history, mission, vision, values
- **Admin Panel**: Member management, statistics, content moderation
- **Profile**: Complete profile management with privacy settings
- **PWA**: Installable, offline-capable, push notifications
- **Themes**: Light/Dark/System theme support
- **Languages**: English and Kinyarwanda support
- **Security**: Firestore security rules, role-based access control

## Tech Stack

- **Frontend**: Vanilla HTML, CSS, JavaScript (ES Modules)
- **Backend**: Firebase (Auth, Firestore, Storage, Messaging, Hosting)
- **Architecture**: Modular, component-based with clean separation of concerns

## Project Structure

```
itetero/
├── public/                 # Firebase hosting directory
│   ├── index.html         # Main entry point
│   ├── manifest.json      # PWA manifest
│   ├── service-worker.js  # Service worker for offline support
│   ├── favicon.svg        # App icon
│   ├── images/            # Static images
│   └── src/               # Source files (copied from src/)
├── src/                   # Source code
│   ├── css/
│   │   └── main.css       # Main stylesheet
│   ├── js/
│   │   ├── app.js         # Application entry point
│   │   ├── firebase-config.js
│   │   ├── utils/         # Utility modules
│   │   └── modules/       # Feature modules
├── firebase.json          # Firebase configuration
├── firestore.rules        # Firestore security rules
├── firestore.indexes.json # Firestore indexes
├── storage.rules          # Firebase Storage rules
└── README.md
```

## Setup Instructions

### 1. Firebase Project Setup

1. Create a new Firebase project at [Firebase Console](https://console.firebase.google.com)
2. Enable the following services:
   - **Authentication**: Email/Password provider
   - **Firestore Database**: Start in production mode
   - **Storage**: Start in production mode
   - **Messaging**: For push notifications
   - **Hosting**: For deployment

### 2. Configure Firebase

1. Copy `src/js/firebase-config.js` and replace the placeholder config with your Firebase project config:

```javascript
const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT_ID.appspot.com",
  messagingSenderId: "YOUR_SENDER_ID",
  appId: "YOUR_APP_ID"
};
```

### 3. Deploy Security Rules

```bash
# Deploy Firestore rules
firebase deploy --only firestore:rules

# Deploy Storage rules
firebase deploy --only storage

# Deploy Firestore indexes
firebase deploy --only firestore:indexes
```

### 4. Create Initial Admin User

1. Register a new account through the app
2. In Firebase Console > Firestore, find the user document in `users` collection
3. Update the document:
   - `role`: `"super_admin"`
   - `status`: `"approved"`
   - `committeeMember`: `true`

### 5. Deploy to Firebase Hosting

```bash
# Install Firebase CLI
npm install -g firebase-tools

# Login
firebase login

# Initialize (select Hosting, use 'public' as public directory)
firebase init

# Deploy
firebase deploy
```

## Development

### Local Development

Serve the `public` directory with any static file server:

```bash
# Using Python
cd public && python -m http.server 8000

# Using Node.js (http-server)
npx http-server public -p 8000

# Using VS Code Live Server extension
# Right-click index.html > "Open with Live Server"
```

### Firebase Emulators (Recommended)

```bash
# Start emulators
firebase emulators:start

# Access emulator UI at http://localhost:4000
```

## Key Modules

| Module | File | Description |
|--------|------|-------------|
| Auth | `src/js/modules/auth.js` | Registration, login, password reset |
| Navigation | `src/js/modules/navigation.js` | Page routing, mobile navigation |
| Theme | `src/js/modules/theme.js` | Light/Dark/System theme management |
| Language | `src/js/utils/i18n.js` | English/Kinyarwanda translations |
| Chat | `src/js/modules/chat.js` | Real-time messaging (4 chat types) |
| Dashboard | `src/js/modules/dashboard.js` | Member dashboard with stats |
| Gallery | `src/js/modules/gallery.js` | Photo/video albums |
| Events | `src/js/modules/events.js` | Event management |
| Announcements | `src/js/modules/announcements.js` | Targeted announcements |
| About | `src/js/modules/about.js` | Editable about page content |
| Admin | `src/js/modules/admin.js` | Administration dashboard |
| Profile | `src/js/modules/profile.js` | User profile management |
| Settings | `src/js/modules/settings.js` | App preferences |

## User Roles & Permissions

| Role | Permissions |
|------|-------------|
| Super Admin | Full system access, manage admins, all subfamilies |
| ITETERO Admin | Member management, announcements, events, gallery |
| Subfamily Leader | Manage own subfamily, subfamily announcements |
| Committee Member | Committee chat, committee announcements |
| Member | Participate in chats, view events/announcements/gallery |

## Security

All permissions are enforced through **Firestore Security Rules** (`firestore.rules`), not just UI hiding. Key protections:

- Users can only read/write their own data (or admin-permitted data)
- Subfamily chats restricted to subfamily members
- Committee chats restricted to committee members
- Private chats only accessible to participants
- Admin operations require appropriate role
- File uploads validated by type and size

## PWA Features

- **Installable**: Add to home screen on mobile/desktop
- **Offline**: Service worker caches static assets and recent content
- **Push Notifications**: Firebase Cloud Messaging integration
- **Fast Loading**: Optimized caching strategies

## Browser Support

- Chrome 80+
- Firefox 75+
- Safari 14+
- Edge 80+

## Deployment Checklist

- [ ] Firebase project created and configured
- [ ] Authentication providers enabled
- [ ] Firestore database created with rules deployed
- [ ] Storage bucket created with rules deployed
- [ ] Firestore indexes deployed
- [ ] Firebase config updated in `firebase-config.js`
- [ ] Initial super admin user created
- [ ] Custom domain configured (optional)
- [ ] PWA icons generated (72x72 to 512x512)
- [ ] Tested on mobile and desktop
- [ ] Deployed to Firebase Hosting

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## License

This project is proprietary to the AERG association.

## Support

For technical support, contact the ITETERO development team or create an issue in the repository.