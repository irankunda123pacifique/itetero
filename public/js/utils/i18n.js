/* ==========================================================================
   Internationalization (i18n) Utility
   ========================================================================== */

const translations = {
  en: {
    // General
    loading: 'Loading...',
    close: 'Close',
    cancel: 'Cancel',
    welcome_back: 'Welcome Back',
    sign_in_to_continue: 'Sign in to your ITETERO account',
    email_or_phone: 'Email or Phone',
    password: 'Password',
    remember_me: 'Remember me',
    forgot_password: 'Forgot Password?',
    sign_in: 'Sign In',
    or: 'or',
    no_account: 'Don\'t have an account?',
    register_now: 'Register Now',
    join_itetero: 'Join ITETERO',
    create_account: 'Create your family account',
    create_family_account: 'Create your family account and connect with your loved ones',
    personal_info: 'Personal Information',
    personal_info_desc: 'Tell us about yourself',
    personal: 'Personal',
    family: 'Family',
    committee: 'Committee',
    full_name: 'Full Names',
    email: 'Email',
    phone: 'Phone',
    gender: 'Gender',
    select_gender: 'Select',
    male: 'Male',
    female: 'Female',
    other: 'Other',
    prefer_not: 'Prefer not to say',
    date_of_birth: 'Date of Birth',
    profile_picture: 'Profile Picture',
    choose_photo: 'Choose Photo',
    no_file_chosen: 'No file chosen',
    family_info: 'Family Information',
    family_info_desc: 'Select your subfamily and describe your role',
    subfamily: 'Subfamily',
    intwari: 'INTWARI',
    intwari_desc: 'The Brave Ones',
    ingenzi: 'INGENZI',
    ingenzi_desc: 'The Excellent Ones',
    isange: 'ISANGE',
    isange_desc: 'The Peaceful Ones',
    family_name: 'Family Names',
    school_university: 'School / University',
    school_hint: 'The school or university where you study',
    school_not_set: 'School not provided',
    role_in_family: 'Role in Family',
    select_role: 'Select role',
    parent: 'Parent',
    child: 'Child',
    sibling: 'Sibling',
    spouse: 'Spouse',
    other_role: 'Other',
    position_in_itetero: 'Position in ITETERO (if any)',
    account_info: 'Account Information',
    account_info_desc: 'Create your login credentials',
    account: 'Account',
    your_role: 'Your Role',
    your_role_hint: 'Write the role you serve in the family or ITETERO',
    phone_optional: 'Phone (optional)',
    confirm_password: 'Confirm Password',
    password_strength: 'Password strength',
    terms_conditions: 'Terms & Conditions',
    privacy_policy: 'Privacy Policy',
    submit_registration: 'Submit Registration',
    have_account: 'Already have an account?',
    registration_note: 'You can sign in and join your family chats immediately after registering.',
    committee_request: 'Committee Role Request (Optional)',
    committee_request_desc: 'You can request a committee position. Approval is subject to admin review. Your requested role may differ from your assigned role.',
    security: 'Security',
    security_desc: 'Confirm your invitation code and accept the terms',
    reset_password: 'Reset Password',
    reset_instructions: 'Enter your email or phone to receive a reset link',
    send_reset_link: 'Send Reset Link',
    remember_password: 'Remember your password?',
    registration_pending: 'Registration Pending',
    pending_message: 'Your registration has been submitted and is awaiting administrator approval.',
    pending_notification: 'You will receive a notification once your account is approved.',
    sign_out: 'Sign Out',

    // Auth / Landing
    aerg_family_connection: 'AERG Family Connection',
    stay_connected: 'Stay connected with your family, share, communicate and grow together.',
    login_to_itetero: 'Login to ITETERO',
    access_account_securely: 'Access your account securely',
    email_address: 'Email Address',
    username_or_email: 'Username or Email',
    username: 'Username',
    username_hint: '3–20 characters: lowercase letters, numbers, dots, dashes or underscores',
    create_account_cta: 'Create Account',
    one_family_one_vision: 'One Family · One Vision',
    secure: 'Secure',
    private: 'Private',
    fast: 'Fast',
    auth_copyright: 'ITETERO © 2026 · All rights reserved',
    together_stronger: 'Together, Stronger',

    // Public Homepage
    welcome_itetero: 'Welcome to ITETERO',
    family_platform: 'A Private Family Communication Platform',
    hero_desc: 'Connect with your INTWARI, INGENZI, and ISANGE family members. Share moments, communicate securely, and stay updated on family events.',
    invitation_code: 'Invitation Code',
    invite_code: 'Invitation Code',
    invite_code_hint: 'Get your invitation code from a super admin',
    invalid_invite_code: 'Invalid invitation code. Please try again.',
    intwari_family: 'INTWARI Family',
    intwari_family_desc: 'The Brave Ones - Courage and leadership',
    ingenzi_family: 'INGENZI Family',
    ingenzi_family_desc: 'The Excellent Ones - Achievement and excellence',
    isange_family: 'ISANGE Family',
    isange_family_desc: 'The Peaceful Ones - Harmony and unity',
    footer_text: '© 2026 ITETERO - AERG Family Connection. All rights reserved.',

    // Navigation
    home: 'Home',
    dashboard: 'Dashboard',
    chats: 'Chats',
    gallery: 'Gallery',
    events: 'Events',
    announcements: 'Announcements',
    news: 'News',
    about: 'About',
    admin: 'Admin',
    manage_app: 'Manage App',
    more: 'More',
    profile: 'Profile',
    settings: 'Settings',
    family_info: 'Family Info',
    directory: 'Directory',

    // Home Page
    welcome_to_itetero: 'Welcome to ITETERO',
    itetero_tagline: 'Connecting AERG Families',
    about_itetero: 'About ITETERO',
    our_subfamilies: 'Our Subfamilies',
    latest_announcements: 'Latest Announcements',
    upcoming_events: 'Upcoming Events',
    recent_gallery: 'Recent Gallery',
    recent_activities: 'Recent Activities',
    our_committee: 'Our Committee',
    mission_vision_values: 'Mission, Vision & Values',
    contact_us: 'Contact Us',
    view_all: 'View All',
    no_announcements: 'No announcements yet',
    no_events: 'No upcoming events',
    no_photos: 'No photos yet',

    // Family Information
    family_overview: 'Family Overview',
    subfamilies_detail: 'Subfamilies Detail',
    family_info: 'Family Information',

    // Dashboard
    welcome: 'Welcome',
    your_subfamily: 'Your Subfamily',
    quick_access: 'Quick Access',
    recent_messages: 'Recent Messages',
    unread_notifications: 'Unread Notifications',
    upcoming_events_dash: 'Upcoming Events',
    latest_announcements_dash: 'Latest Announcements',
    recent_photos: 'Recent Photos',
    important_activities: 'Important Activities',
    member_directory: 'Member Directory',
    my_profile: 'My Profile',

    // Member Directory
    directory_desc: 'Find members across the ITETERO family',
    search_directory: 'Search by name, family name, school or role',
    all_members: 'All Members',
    committee_members: 'Committee',
    no_members_found: 'No members match your search',
    member_details: 'Member Details',
    not_shared: 'Not shared',

    // Committee management
    committee_management: 'Committee Management',
    committee_desc: 'Appoint committee members and choose exactly what each person can do.',
    committee_position: 'Committee Position',
    select_member: 'Select a member',
    appoint_committee: 'Appoint to Committee',
    remove_committee: 'Remove from Committee',
    save_permissions: 'Save',
    permissions: 'Permissions',
    permission_canSendOfficialMessages: 'Send official messages',
    permission_canModerateGroupChats: 'Moderate group chats',
    permission_canDeleteGroupMessages: 'Delete group messages',
    permission_canPublishNews: 'Publish news',
    permission_canManageNews: 'Manage news',
    permission_canManageEvents: 'Manage events',
    permission_canUploadGallery: 'Upload gallery media',
    permission_canManageGallery: 'Manage gallery',
    permission_canModerateComments: 'Moderate comments',
    new_member_notification: 'New member registered',
    member_since: 'Member since',

    // Chat
    whole_family_chat: 'Whole Family Chat',
    intwari_chat: 'INTWARI Chat',
    ingenzi_chat: 'INGENZI Chat',
    isange_chat: 'ISANGE Chat',
    committee_chat: 'Committee Chat',
    private_chat: 'Private Chat',
    new_message: 'New Message',
    type_message: 'Type a message...',
    send: 'Send',
    attach: 'Attach',
    voice_message: 'Voice Message',
    reply: 'Reply',
    react: 'React',
    pin: 'Pin',
    unpin: 'Unpin',
    delete: 'Delete',
    edit: 'Edit',
    report: 'Report',
    block: 'Block',
    unblock: 'Unblock',
    search_members: 'Search members...',
    online: 'Online',
    offline: 'Offline',
    delivered: 'Delivered',
    read: 'Read',
    no_messages: 'No messages yet. Start the conversation!',
    no_chats: 'No chats yet',
    load_more: 'Load more messages',
    message_deleted: 'This message was deleted',
    message_edited: 'Edited',
    pinned_message: 'Pinned message',

    // Gallery
    upload_photo: 'Upload Photo',
    upload_video: 'Upload Video',
    create_album: 'Create Album',
    album_name: 'Album Name',
    album_description: 'Album Description',
    event_date: 'Event Date',
    subfamily_filter: 'Subfamily',
    all_subfamilies: 'All Subfamilies',
    comment: 'Comment',
    add_comment: 'Add a comment...',
    post_comment: 'Post',
    like: 'Like',
    unlike: 'Unlike',
    no_albums: 'No albums yet',
    no_media: 'No media in this album',

    // Events
    create_event: 'Create Event',
    event_title: 'Event Title',
    event_description: 'Event Description',
    event_poster: 'Event Poster',
    event_date_time: 'Date & Time',
    event_location: 'Location',
    event_category: 'Category',
    registration_required: 'Registration Required',
    attendance_confirmed: 'Attendance Confirmed',
    confirm_attendance: 'Confirm Attendance',
    cancel_attendance: 'Cancel Attendance',
    event_status_upcoming: 'Upcoming',
    event_status_ongoing: 'Ongoing',
    event_status_completed: 'Completed',
    view_event_photos: 'View Event Photos',
    no_events_found: 'No events found',

    // Announcements
    publish_announcement: 'Publish Announcement',
    announcement_title: 'Title',
    announcement_content: 'Content',
    announcement_audience: 'Audience',
    audience_whole_family: 'Whole ITETERO Family',
    audience_intwari: 'INTWARI Only',
    audience_ingenzi: 'INGENZI Only',
    audience_isange: 'ISANGE Only',
    audience_committee: 'Committee Only',
    attach_document: 'Attach Document',
    pin_announcement: 'Pin Announcement',
    edit_announcement: 'Edit Announcement',
    delete_announcement: 'Delete Announcement',
    no_announcements_found: 'No announcements found',

    // About
    history: 'History',
    relationship_aerg: 'Relationship with AERG',
    mission: 'Mission',
    vision: 'Vision',
    core_values: 'Core Values',
    objectives: 'Objectives',
    leadership: 'Leadership',
    committee_info: 'Committee Information',
    activities_achievements: 'Activities & Achievements',
    edit_content: 'Edit Content',
    save_changes: 'Save Changes',

    // Admin
    admin_dashboard: 'Admin Dashboard',
    member_management: 'Member Management',
    chat_management: 'Chat Management',
    content_management: 'Content Management',
    statistics: 'Statistics',
    total_members: 'Total Members',
    intwari_members: 'INTWARI Members',
    ingenzi_members: 'INGENZI Members',
    isange_members: 'ISANGE Members',
    pending_registrations: 'Pending Registrations',
    upcoming_events_count: 'Upcoming Events',
    gallery_albums_count: 'Gallery Albums',
    recent_activities_count: 'Recent Activities',
    approve: 'Approve',
    reject: 'Reject',
    suspend: 'Suspend',
    deactivate: 'Deactivate',
    activate: 'Activate',
    assign_subfamily: 'Assign Subfamily',
    manage_committee: 'Manage Committee',
    search_members_admin: 'Search members...',
    filter_by_status: 'Filter by Status',
    filter_by_subfamily: 'Filter by Subfamily',
    filter_by_role: 'Filter by Role',
    all_status: 'All Status',
    all_roles: 'All Roles',
    invitation_codes: 'Invitation Codes',
    invitation_codes_desc: 'Generate single-use or multi-use codes for new members. The family code 11nov2006 always works.',
    code_optional: 'Code (leave blank to auto-generate)',
    max_uses: 'Maximum uses',
    expiry_days: 'Expires after (days)',
    generate_code: 'Generate Code',

    // Profile
    edit_profile: 'Edit Profile',
    change_password: 'Change Password',
    current_password: 'Current Password',
    new_password: 'New Password',
    confirm_new_password: 'Confirm New Password',
    update_profile: 'Update Profile',
    privacy_settings: 'Privacy Settings',
    show_phone: 'Show Phone Number',
    show_email: 'Show Email',
    show_birthday: 'Show Birthday',
    notification_settings: 'Notification Settings',
    push_notifications: 'Push Notifications',
    email_notifications: 'Email Notifications',
    chat_notifications: 'Chat Notifications',
    event_notifications: 'Event Notifications',
    announcement_notifications: 'Announcement Notifications',

    // Settings
    theme: 'Theme',
    light_mode: 'Light Mode',
    dark_mode: 'Dark Mode',
    language: 'Language',
    english: 'English',
    kinyarwanda: 'Kinyarwanda',
    account_security: 'Account Security',
    two_factor_auth: 'Two-Factor Authentication',
    login_activity: 'Login Activity',
    data_privacy: 'Data Privacy',
    export_data: 'Export My Data',
    delete_account: 'Delete Account',

    // Notifications
    new_message_notif: 'New message from {name}',
    new_announcement_notif: 'New announcement: {title}',
    upcoming_event_notif: 'Upcoming event: {title}',
    event_changed_notif: 'Event updated: {title}',
    registration_approved: 'Your registration has been approved!',
    registration_rejected: 'Your registration was not approved',
    mark_all_read: 'Mark all as read',
    no_notifications: 'No notifications',

    // Errors
    init_error: 'Failed to initialize application',
    network_error: 'Network error. Please check your connection.',
    auth_error: 'Authentication error. Please sign in again.',
    permission_denied: 'You don\'t have permission to perform this action.',
    validation_error: 'Please check your input and try again.',
    upload_error: 'Failed to upload file. Please try again.',
    delete_error: 'Failed to delete. Please try again.',
    save_error: 'Failed to save changes. Please try again.',
    load_error: 'Failed to load data. Please refresh the page.',

    // Success
    profile_updated: 'Profile updated successfully',
    password_changed: 'Password changed successfully',
    registration_submitted: 'Registration submitted for approval',
    event_created: 'Event created successfully',
    announcement_published: 'Announcement published',
    album_created: 'Album created successfully',
    photo_uploaded: 'Photo uploaded successfully',
    comment_posted: 'Comment posted',

    // Time
    just_now: 'Just now',
    minutes_ago: '{count} minutes ago',
    hours_ago: '{count} hours ago',
    days_ago: '{count} days ago',
    weeks_ago: '{count} weeks ago',
    months_ago: '{count} months ago',
    years_ago: '{count} years ago'
  },

  rw: {
    // General
    loading: 'Bikiri...',
    welcome_back: 'Murakaza Neza',
    sign_in_to_continue: 'Injira mu konti yawe ya ITETERO',
    email_or_phone: 'Imeyili cyangwa Nnimero',
    password: 'Ijambobanga',
    remember_me: 'Ndibikumbure',
    forgot_password: 'Wibagiwe Ijambobanga?',
    sign_in: 'Injira',
    or: 'cyangwa',
    no_account: 'Nta konti ufite?',
    register_now: 'Iyandikishe Ubu',
    join_itetero: 'Hunganira ITETERO',
    create_account: 'Funga konti yawe y\'umuryango',
    create_family_account: 'Fungura konti y\'umuryango wawe kandi uhuze n\'abakunzi bawe',
    personal_info: 'Amakuru Y\'Umuntu',
    personal_info_desc: 'Tubwire ibikuranga',
    personal: 'Umuntu',
    family: 'Umuryango',
    committee: 'Komite',
    full_name: 'Amazina Yose',
    email: 'Imeyili',
    phone: 'Nnimero',
    gender: 'Ubwoko',
    select_gender: 'Hitamo',
    male: 'Gabo',
    female: 'Gore',
    other: 'Ibindi',
    prefer_not: 'Sinkeneye kubivuga',
    date_of_birth: 'Itariki y\'Kuvuka',
    profile_picture: 'Ishusho y\'Porofile',
    choose_photo: 'Hitamo Ishusho',
    no_file_chosen: 'Nta dosiye yahagazwe',
    family_info: 'Amakuru y\'Umuryango',
    family_info_desc: 'Hitamo umuryango wawe kandi usobanure inshingano zawe',
    subfamily: 'Umuryango',
    intwari: 'INTWARI',
    intwari_desc: 'Abashumba',
    ingenzi: 'INGENZI',
    ingenzi_desc: 'Bakomeye',
    isange: 'ISANGE',
    isange_desc: 'Bamateka',
    family_name: 'Izina ry\'Umuryango',
    role_in_family: 'Ikiganiro mu Muryango',
    select_role: 'Hitamo ikiganiro',
    parent: 'Umubyeyi',
    child: 'Umwana',
    sibling: 'Mukuru/Umuto',
    spouse: 'Mukwe/Mugore',
    other_role: 'Ibindi',
    position_in_itetero: 'Ikiganiro mu ITETERO (iba byo)',
    account_info: 'Amakuru y\'Konti',
    account_info_desc: 'Kora imeyili n\'ijambobanga byawe',
    account: 'Konti',
    your_role: 'Inshingano Yawe',
    your_role_hint: 'Andika inshingano utanga mu muryango cyangwa ITETERO',
    phone_optional: 'Nnimero (si ngombwa)',
    confirm_password: 'Emeza Ijambobanga',
    password_strength: 'Imbaraga z\'Ijambobanga',
    terms_conditions: 'Ibikorwa n\'Ibishingiro',
    privacy_policy: 'Politiki y\'Ibanga',
    submit_registration: 'Ohereza Iyandikishe',
    have_account: 'Ufite konti nyuma?',
    registration_note: 'Iyandikishe ryawe rizabikwa n\'umuyobozi. Uzabonye ubutumwa bwitegurijwe.',
    committee_request: 'Gusaba Inshingano mu Komite (Bitegetswe)',
    committee_request_desc: 'Urashobora gusaba inshingano mu komite. Kwemezwa bishingiye ku mugenzuzi. Inshingano usabye ishobora gutandukana n\'iyo uzahabwa.',
    security: 'Umutekano',
    security_desc: 'Emeza kodi y\'ivugabutumwa kandi wemere amabwiriza',
    reset_password: 'Ongera Ijambobanga',
    reset_instructions: 'Andika imeyili cyangwa nnimero kugira ufate inyunguruzo yo gukoresha ijambobanga rishya',
    send_reset_link: 'Ohereza Inyunguruzo',
    remember_password: 'Wibuka ijambobanga?',
    registration_pending: 'Iyandikishe Iriteguriwe',
    pending_message: 'Iyandikishe ryawe ryoherejwe kandi rirondera kwemera kw\'umuyobozi.',
    pending_notification: 'Uzabonye ubutumwa bwitegurijwe nk\'ico konti yako irakwiriye.',
    sign_out: 'Sohoka',

    // Auth / Landing
    aerg_family_connection: 'Ihuza ry\'Umuryango wa AERG',
    stay_connected: 'Gumana n\'umuryango wawe, sangiza, vugana kandi mukure hamwe.',
    login_to_itetero: 'Injira muri ITETERO',
    access_account_securely: 'Injira mu konti yawe mu mutekano',
    email_address: 'Aderesi ya Imeyili',
    username_or_email: 'Izina ry\'umukoresha cyangwa Imeyili',
    username: 'Izina ry\'umukoresha',
    username_hint: 'Inyuguti 3–20: nto, imibare, utudomo, uturongo cyangwa uduce',
    create_account_cta: 'Fungura Konti',
    one_family_one_vision: 'Umuryango Umwe · Icyerekezo Kimwe',
    secure: 'Umutekano',
    private: 'Ibanga',
    fast: 'Byihuse',
    auth_copyright: 'ITETERO © 2026 · Uburenganzira bwose burafitwe',
    together_stronger: 'Hamwe, Tukomeye',

    // Public Homepage
    welcome_itetero: 'Murakaza Neza mu ITETERO',
    family_platform: 'Ikigo cy\'Mumenyekanisha cy\'Umuryango',
    hero_desc: 'Hunganira n\'abatware b\'umuryango wawe ba INTWARI, INGENZI, na ISANGE. Shyirahamwe ibyizere, vugana n\'umutekano, kandi ube kumenyereye ibikorwa by\'umuryango.',
    invitation_code: 'Kodi y\'Ivugabutumwa',
    invite_code: 'Kodi y\'Ivugabutumwa',
    invite_code_hint: 'Fata kodi y\'ivugabutumwa ku muyobozi mukuru',
    invalid_invite_code: 'Kodi y\'ivugabutumwa ntiyemewe. Ongera ugerageze.',
    intwari_family: 'Umuryango wa INTWARI',
    intwari_family_desc: 'Abashumba - Urumuri n\'Uyobozi',
    ingenzi_family: 'Umuryango wa INGENZI',
    ingenzi_family_desc: 'Bakomeye - Imyizerere n\'Ubuziranenge',
    isange_family: 'Umuryango wa ISANGE',
    isange_family_desc: 'Bamateka - Umuhoro n\'Ubumwe',
    footer_text: '© 2026 ITETERO - Guhunganira Umuryango wa AERG. Uburenganzira bwose bufunguwe.',

    // Navigation
    home: 'Ahabanza',
    dashboard: 'Dushobozi',
    chats: 'Mavugano',
    gallery: 'Ibishusho',
    events: 'Ibikorwa',
    announcements: 'Ibitangazamakuru',
    news: 'Amakuru',
    about: 'Ibyerekeye',
    admin: 'Uyobozi',
    manage_app: 'Genzura Porogaramu',
    more: 'Bindi',
    profile: 'Porofile',
    settings: 'Amasezerano',
    family_info: 'Amakuru y\'Umuryango',

    // Home Page
    welcome_to_itetero: 'Murakaza Neza mu ITETERO',
    itetero_tagline: 'Guhunganira Imiryango ya AERG',
    about_itetero: 'Ibyerekeye ITETERO',
    our_subfamilies: 'Imiryango Yacu',
    latest_announcements: 'Ibitangazamakuru Bya Vuba',
    upcoming_events: 'Ibikorwa Bizaza',
    recent_gallery: 'Ibishusho Byavuye',
    recent_activities: 'Ibikorwa Byavuye',
    our_committee: 'Komite Yacu',
    mission_vision_values: 'Umuhigo, Umuco n\'Imirire',
    contact_us: 'Twandikire',
    view_all: 'Reba Byose',
    no_announcements: 'Nta bitangazamakuru byaba',
    no_events: 'Nta bikorwa bizaza',
    no_photos: 'Nta bishusho byaba',

    // Family Information
    family_overview: 'Ibigaraguzo by\'Umuryango',
    subfamilies_detail: 'Ibisa nka bye by\'Imiryango',
    family_info: 'Amakuru y\'Umuryango',

    // Dashboard
    welcome: 'Murakaza',
    your_subfamily: 'Umuryango Wawe',
    quick_access: 'Kwinjira Bihute',
    recent_messages: 'Ubutumwa Bwavuye',
    unread_notifications: 'Ibirusohozo Ntibisomwye',
    upcoming_events_dash: 'Ibikorwa Bizaza',
    latest_announcements_dash: 'Ibitangazamakuru Bya Vuba',
    recent_photos: 'Ibishusho Byavuye',
    important_activities: 'Ibikorwa Byihutirwa',
    member_directory: 'Moderi w\'Abaturage',
    my_profile: 'Porofile Yanjye',

    // Chat
    whole_family_chat: 'Mavugano y\'Umuryango Wose',
    intwari_chat: 'Mavugano ya INTWARI',
    ingenzi_chat: 'Mavugano ya INGENZI',
    isange_chat: 'Mavugano ya ISANGE',
    committee_chat: 'Mavugano ya Komite',
    private_chat: 'Mavugano Y\'Umuntu',
    new_message: 'Ubutumwa Bushya',
    type_message: 'Andika ubutumwa...',
    send: 'Ohereza',
    attach: 'Jya Hamwe',
    voice_message: 'Ubutumwa bwa Inzoga',
    reply: 'Subira',
    react: 'Kurondera',
    pin: 'Komeza',
    unpin: 'Siba Gukomeza',
    delete: 'Siba',
    edit: 'Hindura',
    report: 'Raporota',
    block: 'Rwanya',
    unblock: 'Kurekura',
    search_members: 'Shaka abaturage...',
    online: 'Oline',
    offline: 'Ntaho',
    delivered: 'Yoherejwe',
    read: 'Bisomwe',
    no_messages: 'Nta butumwa buba. Tangira ivugano!',
    no_chats: 'Nta mavugano yaba',
    load_more: 'Ongeza ubutumwa',
    message_deleted: 'Ubu butumwa bwavuyiwe',
    message_edited: 'Byahinduwe',
    pinned_message: 'Ubutumwa bwakomejwe',

    // Gallery
    upload_photo: 'Ongera Ishusho',
    upload_video: 'Ongera Vidiyo',
    create_album: 'Funga Aلبوم',
    album_name: 'Izina ry\'Albumu',
    album_description: 'Sobanura Albumu',
    event_date: 'Itariki y\'Ikigorwa',
    subfamily_filter: 'Umuryango',
    all_subfamilies: 'Imiryango Yose',
    comment: 'Ibitekerezo',
    add_comment: 'Ongera ibitekerezo...',
    post_comment: 'Tanga',
    like: 'Byishimiye',
    unlike: 'Siba Byishimiye',
    no_albums: 'Nta albumu ziba',
    no_media: 'Nta dosiye mu albumu iyi',

    // Events
    create_event: 'Funga Ikigorwa',
    event_title: 'Izina ry\'Ikigorwa',
    event_description: 'Sobanura Ikigorwa',
    event_poster: 'Posita y\'Ikigorwa',
    event_date_time: 'Itariki n\'Igihe',
    event_location: 'Aho Bigera',
    event_category: 'Ubwoko bwa Ikigorwa',
    registration_required: 'Iyandikishe Bikenewe',
    attendance_confirmed: 'Ukubona Kwakiriye',
    confirm_attendance: 'Emeza Ukubona',
    cancel_attendance: 'Siba Ukubona',
    event_status_upcoming: 'Bizaza',
    event_status_ongoing: 'Bikora Ubu',
    event_status_completed: 'Byarangije',
    view_event_photos: 'Reba Ibishusho by\'Ikigorwa',
    no_events_found: 'Nta bikorwa byabonetse',

    // Announcements
    publish_announcement: 'Tanga Icyatangazwa',
    announcement_title: 'Izina',
    announcement_content: 'Ibintu',
    announcement_audience: 'Abakurikirana',
    audience_whole_family: 'Umuryango Wose wa ITETERO',
    audience_intwari: 'INTWARI Gusa',
    audience_ingenzi: 'INGENZI Gusa',
    audience_isange: 'ISANGE Gusa',
    audience_committee: 'Komite Gusa',
    attach_document: 'Jya Inyandiko',
    pin_announcement: 'Komeza Icyatangazwa',
    edit_announcement: 'Hindura Icyatangazwa',
    delete_announcement: 'Siba Icyatangazwa',
    no_announcements_found: 'Nta bitangazamakuru byabonetse',

    // About
    history: 'Imyaka',
    relationship_aerg: 'Umuhanzu n\'AERG',
    mission: 'Umuhigo',
    vision: 'Umuco',
    core_values: 'Imirire Myihutirwa',
    objectives: 'Intego',
    leadership: 'Uyobozi',
    committee_info: 'Amakuru y\'Komite',
    activities_achievements: 'Ibikorwa n\'Imyizerere',
    edit_content: 'Hindura Ibintu',
    save_changes: 'Bika Ibiguze',

    // Admin
    admin_dashboard: 'Dushobozi y\'Umuyobozi',
    member_management: 'Gushakashatsa Abaturage',
    chat_management: 'Gushakashatsa Mavugano',
    content_management: 'Gushakashatsa Ibintu',
    statistics: 'Ibiro',
    total_members: 'Abaturage Bose',
    intwari_members: 'Abaturage ba INTWARI',
    ingenzi_members: 'Abaturage ba INGENZI',
    isange_members: 'Abaturage ba ISANGE',
    pending_registrations: 'Iyandikishe Iriteguriwe',
    upcoming_events_count: 'Ibikorwa Bizaza',
    gallery_albums_count: 'Albumu z\'Ibishusho',
    recent_activities_count: 'Ibikorwa Byavuye',
    approve: 'Emeza',
    reject: 'Gana',
    suspend: 'Ruhuka',
    deactivate: 'Siba Gukora',
    activate: 'Tangiza Gukora',
    assign_subfamily: 'Gahunda Umuryango',
    manage_committee: 'Shakashatsa Komite',
    search_members_admin: 'Shaka abaturage...',
    filter_by_status: 'Kagira amafoto y\'Imbere',
    filter_by_subfamily: 'Kagira Umuryango',
    filter_by_role: 'Kagira Ikiganiro',
    all_status: 'Imbere Yose',
    all_roles: 'Ibiganiro Byose',
    invitation_codes: 'Kodi z\'Ivugabutumwa',
    invitation_codes_desc: 'Kora kodi z\'abanyamuryango bashya. Kodi y\'umuryango 11nov2006 ikora buri gihe.',
    code_optional: 'Kodi (siga ubusa niba ushaka iyikorwa yonyine)',
    max_uses: 'Umubare ntarengwa w\'abayikoresha',
    expiry_days: 'Irangira nyuma y\'iminsi',
    generate_code: 'Kora Kodi',

    // Profile
    edit_profile: 'Hindura Porofile',
    change_password: 'Hindura Ijambobanga',
    current_password: 'Ijambobanga rya Ubu',
    new_password: 'Ijambobanga Rishya',
    confirm_new_password: 'Emeza Ijambobanga Rishya',
    update_profile: 'Hindura Porofile',
    privacy_settings: 'Amasezerano y\'Ibanga',
    show_phone: 'Rebura Nnimero',
    show_email: 'Rebura Imeyili',
    show_birthday: 'Rebura Itariki y\'Kuvuka',
    notification_settings: 'Amasezerano y\'Ibirusohozo',
    push_notifications: 'Ibirusohozo by\'Ongera',
    email_notifications: 'Ibirusohozo by\'Imeyili',
    chat_notifications: 'Ibirusohozo by\'Mavugano',
    event_notifications: 'Ibirusohozo by\'Ibikorwa',
    announcement_notifications: 'Ibirusohozo by\'Ibitangazamakuru',

    // Settings
    theme: 'Umwanya',
    light_mode: 'Umwanya wo Kwizera',
    dark_mode: 'Umwanya wo Mwijima',
    language: 'Ururimi',
    english: 'Icyongereza',
    kinyarwanda: 'Ikinyarwanda',
    account_security: 'Umutekano w\'Konti',
    two_factor_auth: 'Kwemeza ku Buryo Bwa Kabiri',
    login_activity: 'Ibikorwa byo Kwinjira',
    data_privacy: 'Ibanga ry\'Amakuru',
    export_data: 'Ohereza Amakuru Yanjye',
    delete_account: 'Siba Konti',

    // Notifications
    new_message_notif: 'Ubutumwa bushya kuva kwa {name}',
    new_announcement_notif: 'Icyatangazwa gishya: {title}',
    upcoming_event_notif: 'Ikigorwa gizaza: {title}',
    event_changed_notif: 'Ikigorwa cyahindutse: {title}',
    registration_approved: 'Iyandikishe ryawe ryemeye!',
    registration_rejected: 'Iyandikishe ryawe ntarwemeye',
    mark_all_read: 'Emeza byose byasomwe',
    no_notifications: 'Nta birusohozo',

    // Errors
    init_error: 'Ntabwo aplikiyasiyo yatangije neza',
    network_error: 'Ikibazo cyo mu mbuga hanganiro. Reba ubuhwe.',
    auth_error: 'Ikibazo cyo kwemeza. Ongera uwinjire.',
    permission_denied: 'Ntufite uburenganzira bwo gukora iki.',
    validation_error: 'Reba uyanditse none ongira ugerageze.',
    upload_error: 'Dosiye nta yoherejwe. Gerageza none.',
    delete_error: 'Ntabwo byavuyiwe. Gerageza none.',
    save_error: 'Ibiguzo ntabwo byabikijwe. Gerageza none.',
    load_error: 'Amakuru nta yabonyewo. Ongeza ufasha peji.',

    // Success
    profile_updated: 'Porofile yahindutse neza',
    password_changed: 'Ijambobanga ryahindutse neza',
    registration_submitted: 'Iyandikishe ryohererejwe kugira kwemererwa',
    event_created: 'Ikigorwa cyafunguwe neza',
    announcement_published: 'Icyatangazwa cyatangajwe',
    album_created: 'Albumu yafunguwe neza',
    photo_uploaded: 'Ishusho yoherejwe neza',
    comment_posted: 'Ibitekerezo byatangajwe',

    // Time
    just_now: 'Ubu kugeza ubu',
    minutes_ago: 'imizungurire {count} yiheze',
    hours_ago: 'amasaa {count} yiheze',
    days_ago: 'iminsi {count} yiheze',
    weeks_ago: 'icyumweru {count} cyiheze',
    months_ago: 'ukwezi {count} kwiheze',
    years_ago: 'imyaka {count} yiheze'
  }
};

export class LanguageManager {
  constructor() {
    this.currentLang = localStorage.getItem('itetero_language') || 'en';
    this.translations = translations;
    this.listeners = new Set();
    this.init();
  }

  init() {
    // Apply saved language
    this.applyLanguage(this.currentLang);

    // Update toggle buttons
    this.updateToggles(this.currentLang);

    // Translate static elements
    this.translatePage();
  }

  toggle() {
    const newLang = this.currentLang === 'en' ? 'rw' : 'en';
    this.setLanguage(newLang);
  }

  setLanguage(lang) {
    if (!this.translations[lang]) return;

    this.currentLang = lang;
    localStorage.setItem('itetero_language', lang);
    this.applyLanguage(lang);
    this.translatePage();

    // Notify listeners
    this.listeners.forEach(cb => cb(lang));

    // Update toggle buttons
    this.updateToggles(lang);
  }

  updateToggles(lang) {
    document.querySelectorAll('#language-toggle .lang-text, #auth-language-toggle .lang-text')
      .forEach(el => { el.textContent = lang.toUpperCase(); });
  }

  applyLanguage(lang) {
    document.documentElement.lang = lang;
    document.documentElement.dir = 'ltr';
  }

  translatePage(root = document) {
    const scope = root || document;
    // Translate elements with data-i18n attribute
    scope.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.dataset.i18n;
      const translation = this.t(key);
      if (translation && translation !== key) {
        if (el.tagName === 'INPUT' && ['text', 'email', 'tel', 'password', 'search'].includes(el.type)) {
          el.placeholder = translation;
        } else if (el.tagName === 'OPTION') {
          el.textContent = translation;
        } else if (el.children.length === 0) {
          el.textContent = translation;
        }
      }
    });

    scope.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
      const key = el.dataset.i18nPlaceholder;
      const translation = this.t(key);
      if (translation && translation !== key) {
        el.placeholder = translation;
      }
    });
  }

  t(key, params = {}) {
    const keys = key.split('.');
    let translation = this.translations[this.currentLang];

    for (const k of keys) {
      if (translation && typeof translation === 'object') {
        translation = translation[k];
      } else {
        translation = undefined;
        break;
      }
    }

    if (!translation) {
      // Fallback to English
      translation = this.translations.en;
      for (const k of keys) {
        if (translation && typeof translation === 'object') {
          translation = translation[k];
        } else {
          return key; // Return key if not found
        }
      }
    }

    // Replace parameters
    if (typeof translation === 'string' && Object.keys(params).length > 0) {
      return translation.replace(/{(\w+)}/g, (match, param) => params[param] || match);
    }

    return translation;
  }

  onChange(callback) {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }

  getCurrentLanguage() {
    return this.currentLang;
  }
}

export const i18n = {
  t: (key, params) => {
    // This will be replaced by the LanguageManager instance
    return key;
  }
};

// Initialize i18n after LanguageManager is created
export function initI18n(languageManager) {
  i18n.t = (key, params) => languageManager.t(key, params);
}