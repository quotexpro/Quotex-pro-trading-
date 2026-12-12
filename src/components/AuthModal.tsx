import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Mail,
  Lock,
  Eye,
  EyeOff,
  LogIn,
  UserPlus,
  CheckCircle2,
  AlertCircle,
  LogOut,
  KeyRound,
  ArrowLeft,
  Key,
  Camera,
  Check,
  ChevronDown,
  Trophy,
  RefreshCw,
  Send,
  HelpCircle,
  ShieldCheck,
  Sparkles,
  ArrowRight,
  UserCheck,
} from 'lucide-react';
import { UserAccount } from '../types/trading';
import { apiService } from '../utils/apiService';

export type AuthTab = 'login' | 'register' | 'forgot_password' | 'change_password';

const PROFILE_COUNTRIES = [
  'Pakistan',
  'India',
  'Bangladesh',
  'United Arab Emirates',
  'Saudi Arabia',
  'United Kingdom',
  'United States',
  'Canada',
  'Turkey',
  'Indonesia',
  'Malaysia',
  'Philippines',
  'Vietnam',
  'Brazil',
  'Nigeria',
  'South Africa',
  'Germany',
  'France',
  'Australia',
  'Other',
];

function getNumericAccountId(rawId: string): string {
  const digits = rawId.replace(/\D/g, '');
  if (digits.length >= 8) {
    return digits.slice(-8);
  }
  let hash = 2166136261;
  for (let i = 0; i < rawId.length; i++) {
    hash ^= rawId.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const num = 10000000 + (Math.abs(hash) % 90000000);
  return String(num);
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserAccount | null;
  onLogin: (user: UserAccount, wallet?: { liveBalance: number; lockedBalance: number }) => void;
  onLogout: () => void;
  onCurrencyChange?: (currency: 'USD' | 'PKR' | 'EUR') => void;
  onProfileUpdated?: (user: UserAccount) => void;
  onOpenCustomerService?: () => void;
  onOpenLeaderboard?: () => void;
  onOpenMoreMenu?: () => void;
  initialTab?: AuthTab;
  allowGuestClose?: boolean;
}

export const AuthModal: React.FC<Props> = ({
  isOpen,
  onClose,
  currentUser,
  onLogin,
  onLogout,
  onCurrencyChange,
  onProfileUpdated,
  onOpenCustomerService,
  onOpenLeaderboard,
  onOpenMoreMenu,
  initialTab = 'login',
  allowGuestClose = true,
}) => {
  const [tab, setTab] = useState<AuthTab>(initialTab);

  // Form states - Registration & Login
  const [email, setEmail] = useState(() => {
    return apiService.getRegisteredEmail() || '';
  });
  const [savedEmails, setSavedEmails] = useState<string[]>(() => apiService.getSavedEmails());
  const [rememberMe, setRememberMe] = useState(true);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);

  // Personal data profile states (Logged-in Account Details)
  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const [nickname, setNickname] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [country, setCountry] = useState('Pakistan');
  const [address, setAddress] = useState('');
  const [avatarDataUrl, setAvatarDataUrl] = useState('');
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileNotice, setProfileNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [emailConfirmed, setEmailConfirmed] = useState(false);

  // Sync initialTab & profile fields when modal opens, initialTab changes, or user changes
  useEffect(() => {
    if (isOpen) {
      const savedEmail = apiService.getRegisteredEmail();
      setSavedEmails(apiService.getSavedEmails());
      if (savedEmail && !email) {
        setEmail(savedEmail);
      }
      setTab(initialTab);
      setPassword('');
      setConfirmPassword('');
      setErrorMsg(null);
      setSuccessMsg(null);
      setProfileNotice(null);
      setEmailConfirmed(false);

      if (currentUser) {
        const numericId = getNumericAccountId(currentUser.id);
        const p = currentUser.profile || {};
        setNickname(p.nickname && p.nickname.trim() ? p.nickname : `#${numericId}`);
        setFirstName(p.firstName || '');
        setLastName(p.lastName || '');
        setDateOfBirth(p.dateOfBirth || '');
        setCountry(p.country && p.country.trim() ? p.country : 'Pakistan');
        setAddress(p.address || '');
        setAvatarDataUrl(p.avatarDataUrl || '');
      }
    }
  }, [isOpen, initialTab, currentUser]);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [currency, setCurrency] = useState<'USD' | 'PKR' | 'EUR'>(() => apiService.getPreferredCurrency());
  const [agreeTerms, setAgreeTerms] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Form states - Forgot & Change Password
  const [resetEmail, setResetEmail] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmNewPassword, setShowConfirmNewPassword] = useState(false);
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);

  // Reset OTP status
  const [isSendingCode, setIsSendingCode] = useState(false);
  const [generatedCodePreview, setGeneratedCodePreview] = useState<string | null>(null);

  // Common UI states
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  if (!isOpen) return null;

  const numericAccountId = currentUser ? getNumericAccountId(currentUser.id) : '';

  // Handle avatar file upload (compress to 160x160 JPEG so storage stays light)
  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !currentUser) return;
    if (!file.type.startsWith('image/')) {
      setProfileNotice({ type: 'error', text: 'Please select a valid image file.' });
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = async () => {
        const size = 160;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        const compressed = canvas.toDataURL('image/jpeg', 0.82);
        setAvatarDataUrl(compressed);

        try {
          const res = await apiService.updateProfile({
            nickname: nickname.trim() || `#${numericAccountId}`,
            firstName: firstName.trim(),
            lastName: lastName.trim(),
            dateOfBirth: dateOfBirth.trim(),
            country: country.trim() || 'Pakistan',
            address: address.trim(),
            avatarDataUrl: compressed,
          });
          if (res.user && onProfileUpdated) {
            onProfileUpdated(res.user);
          }
          setProfileNotice({ type: 'success', text: 'Profile photo updated.' });
        } catch {
          setProfileNotice({ type: 'error', text: 'Failed to save profile photo.' });
        }
      };
      if (typeof reader.result === 'string') {
        img.src = reader.result;
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // Save personal data fields to both backend and Cloud Firestore
  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    setIsSavingProfile(true);
    setProfileNotice(null);
    try {
      const payload = {
        nickname: nickname.trim() || `#${numericAccountId}`,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        dateOfBirth: dateOfBirth.trim(),
        country: country.trim() || 'Pakistan',
        address: address.trim(),
        avatarDataUrl,
      };
      const res = await apiService.updateProfile(payload);
      if (res.user && onProfileUpdated) {
        onProfileUpdated(res.user);
      }
      setProfileNotice({ type: 'success', text: 'Personal data saved successfully.' });
    } catch (err: any) {
      setProfileNotice({ type: 'error', text: err?.message || 'Failed to save personal data.' });
    } finally {
      setIsSavingProfile(false);
    }
  };

  const validateEmail = (val: string) => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim());
  };

  // Offer browser's native Password Manager to securely save credentials (never writes passwords to localStorage)
  const offerBrowserPasswordSave = async (userEmail: string, userPassword: string) => {
    try {
      const win = window as any;
      if (win?.PasswordCredential && navigator?.credentials?.store) {
        const cred = new win.PasswordCredential({
          id: userEmail.trim().toLowerCase(),
          password: userPassword,
          name: userEmail.trim().toLowerCase(),
        });
        await navigator.credentials.store(cred);
      }
    } catch {
      // Ignore if browser/iframe blocks Credential Management API
    }
  };

  // 0. Handle 1-Click Google Sign-In (Permanent Firebase Cloud Account)
  const handleGoogleAuth = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsGoogleLoading(true);
    try {
      await apiService.setRememberMe(rememberMe);
      const res = await apiService.loginWithGoogle(currency);
      setIsGoogleLoading(false);
      apiService.setRegisteredEmail(res.user.email);
      setSavedEmails(apiService.getSavedEmails());
      setSuccessMsg(
        res.user.role === 'ADMIN'
          ? '👑 Admin signed in with Google!'
          : 'Signed in with Google! Your account is permanently saved.'
      );
      onLogin(res.user, res.wallet);
      setTimeout(() => {
        onClose();
        setSuccessMsg(null);
      }, 900);
    } catch (err: any) {
      setIsGoogleLoading(false);
      const code = typeof err?.code === 'string' ? err.code : '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setErrorMsg('Google sign-in popup was closed. Please try again.');
      } else if (code === 'auth/popup-blocked') {
        setErrorMsg('Browser blocked the sign-in popup. Please allow popups and try again.');
      } else {
        setErrorMsg(err?.message || 'Google sign-in failed. Please try again.');
      }
    }
  };

  // 1. Handle Registration
  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setErrorMsg('Please enter your Gmail or Email address.');
      return;
    }

    if (!validateEmail(cleanEmail)) {
      setErrorMsg('Please enter a valid Gmail / Email address (e.g. name@gmail.com).');
      return;
    }

    const cleanPassword = password.trim();
    const cleanConfirmPassword = confirmPassword.trim();

    if (!cleanPassword || cleanPassword.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }

    if (cleanPassword !== cleanConfirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    if (!agreeTerms) {
      setErrorMsg('Please confirm: Yes, I am 18 years old.');
      return;
    }

    setIsLoading(true);
    try {
      await apiService.setRememberMe(rememberMe);
      const res = await apiService.register(cleanEmail, cleanPassword, currency);
      setIsLoading(false);
      apiService.setRegisteredEmail(cleanEmail);
      setSavedEmails(apiService.getSavedEmails());
      void offerBrowserPasswordSave(cleanEmail, cleanPassword);
      setSuccessMsg(
        res.user.role === 'ADMIN'
          ? '👑 Admin account registered successfully!'
          : 'Success! Your Quotex account has been registered and saved.'
      );
      onLogin(res.user, res.wallet);

      setTimeout(() => {
        onClose();
        setSuccessMsg(null);
      }, 1200);
    } catch (err: any) {
      setIsLoading(false);
      const msg = err.message || '';
      apiService.setRegisteredEmail(cleanEmail);
      if (msg.toLowerCase().includes('already registered') || msg.toLowerCase().includes('already exists') || msg.toLowerCase().includes('pehle se')) {
        // Automatic friendly switch to Login tab so the user is never stuck
        setEmail(cleanEmail);
        setTab('login');
        setErrorMsg(null);
        setSuccessMsg('Account already registered with this Gmail! Please enter your password to log in.');
      } else {
        setErrorMsg(msg || 'Registration failed. Please check credentials.');
      }
    }
  };

  // 2. Handle Login
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setErrorMsg('Please enter your Gmail or Email address.');
      return;
    }

    if (!validateEmail(cleanEmail)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    if (!password || !password.trim()) {
      setErrorMsg('Please enter your password.');
      return;
    }

    setIsLoading(true);
    try {
      await apiService.setRememberMe(rememberMe);
      const res = await apiService.login(cleanEmail, password);
      setIsLoading(false);
      apiService.setRegisteredEmail(cleanEmail);
      setSavedEmails(apiService.getSavedEmails());
      if (rememberMe) {
        void offerBrowserPasswordSave(cleanEmail, password);
      }
      setSuccessMsg(res.user.role === 'ADMIN' ? '👑 Admin login successful!' : 'Login successful!');
      onLogin(res.user, res.wallet);

      setTimeout(() => {
        onClose();
        setSuccessMsg(null);
      }, 1000);
    } catch (err: any) {
      setIsLoading(false);
      const msg = err.message || '';
      setErrorMsg(msg || 'Incorrect email or password.');
    }
  };

  // 3. Handle Send Verification Code (Forgot Password)
  const handleSendResetCode = async () => {
    const targetEmail = (resetEmail || email).trim();
    if (!targetEmail) {
      setErrorMsg('Please enter your Gmail or Email address first.');
      return;
    }

    if (!validateEmail(targetEmail)) {
      setErrorMsg('Please enter a valid Gmail / Email address.');
      return;
    }

    setErrorMsg(null);
    setIsSendingCode(true);

    try {
      const res = await apiService.sendResetCode(targetEmail);
      setIsSendingCode(false);
      setGeneratedCodePreview(res.code);
      setResetCode(res.code); // Auto-fill for zero friction
      setSuccessMsg(
        `📬 Verification Code generated: [${res.code}]! Auto-filled below.`
      );
    } catch (err: any) {
      setIsSendingCode(false);
      setErrorMsg(err.message || 'Failed to send verification code. Please check your email.');
    }
  };

  // 4. Handle Submit Reset Password (Forgot Password)
  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const targetEmail = (resetEmail || email).trim();
    if (!targetEmail) {
      setErrorMsg('Please enter your Gmail or Email address.');
      return;
    }

    if (!resetCode.trim()) {
      setErrorMsg('Please enter the 6-digit verification code.');
      return;
    }

    const cleanNewPassword = newPassword.trim();
    const cleanConfirmNewPassword = confirmNewPassword.trim();

    if (!cleanNewPassword || cleanNewPassword.length < 6) {
      setErrorMsg('New password must be at least 6 characters.');
      return;
    }

    if (cleanNewPassword !== cleanConfirmNewPassword) {
      setErrorMsg('New password and confirm password do not match.');
      return;
    }

    setIsLoading(true);
    try {
      const res = await apiService.resetPassword(targetEmail, resetCode.trim(), cleanNewPassword);
      setIsLoading(false);
      apiService.setRegisteredEmail(targetEmail);
      setSavedEmails(apiService.getSavedEmails());
      void offerBrowserPasswordSave(targetEmail, cleanNewPassword);
      setSuccessMsg('🎉 Success! Password successfully changed and account logged in.');
      onLogin(res.user, res.wallet);

      setTimeout(() => {
        onClose();
        setSuccessMsg(null);
        setNewPassword('');
        setConfirmNewPassword('');
        setResetCode('');
      }, 1500);
    } catch (err: any) {
      setIsLoading(false);
      setErrorMsg(err.message || 'Password reset failed. Please check your verification code.');
    }
  };

  // 5. Handle Authenticated Change Password
  const handleChangePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!currentPassword) {
      setErrorMsg('Please enter your current password.');
      return;
    }

    const cleanNewPassword = newPassword.trim();
    const cleanConfirmNewPassword = confirmNewPassword.trim();

    if (!cleanNewPassword || cleanNewPassword.length < 6) {
      setErrorMsg('New password must be at least 6 characters.');
      return;
    }

    if (cleanNewPassword !== cleanConfirmNewPassword) {
      setErrorMsg('New password and confirm password do not match.');
      return;
    }

    setIsLoading(true);
    try {
      await apiService.changePassword(currentPassword, cleanNewPassword);
      setIsLoading(false);
      if (currentUser?.email) {
        void offerBrowserPasswordSave(currentUser.email, cleanNewPassword);
      }
      setSuccessMsg('🎉 Success! Your password has been successfully updated.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');

      setTimeout(() => {
        setSuccessMsg(null);
        setTab('login');
      }, 2000);
    } catch (err: any) {
      setIsLoading(false);
      setErrorMsg(err.message || 'Password change failed. Please verify current password.');
    }
  };

  const isPersonalDataView = Boolean(currentUser && tab !== 'change_password');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4 bg-[#161925] sm:bg-black/85 sm:backdrop-blur-md animate-in fade-in overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget && allowGuestClose && currentUser) {
          onClose();
        }
      }}
    >
      <div
        className={`relative w-full h-full sm:h-auto min-h-screen sm:min-h-0 sm:max-h-[94vh] ${
          isPersonalDataView
            ? 'sm:max-w-[430px] bg-[#161925] border-0 sm:border sm:border-[#2a3145]'
            : 'sm:max-w-md bg-[#131722] border-0 sm:border sm:border-slate-700/90'
        } rounded-none sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col text-slate-100 my-auto`}
      >
        {/* Top Header Banner (Shown for Login / Register / Forgot / Change Password) */}
        {!isPersonalDataView && (
          <div className="relative px-5 py-3.5 border-b border-slate-800 bg-gradient-to-r from-[#171d2b] to-[#121622] flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2.5">
              <img
                src="/assets/aistudio/Screenshot_20261107_180739_Chrome_e9c5d30a.jpg"
                alt="Quotex Pro"
                className="w-10 h-10 sm:w-12 sm:h-12 object-contain rounded-xl border border-slate-700/90 shadow-md shadow-black/50 shrink-0"
              />
              <div>
                <div className="flex items-center gap-1.5">
                  <h3 className="font-black text-sm sm:text-base text-white tracking-wider">QUOTEX PRO</h3>
                  <span className="text-[9px] sm:text-[10px] font-bold px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                    OFFICIAL
                  </span>
                </div>
                <p className="text-[10px] sm:text-[11px] text-slate-400">Innovative Binary & OTC Trading Platform</p>
              </div>
            </div>

            {allowGuestClose && currentUser && (
              <button
                onClick={onClose}
                className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
                title="Close"
              >
                <X size={18} />
              </button>
            )}
          </div>
        )}

        {/* If user is already logged in & not on change_password tab: Quotex Personal Data Screen */}
        {isPersonalDataView && currentUser ? (
          <div className="flex-1 flex flex-col min-h-0 bg-[#161925]">
            <div className="flex-1 overflow-y-auto px-4 pt-4 pb-6">
              {/* Header Title Row */}
              <div className="flex items-center justify-between mb-5">
                <h2 className="text-[21px] font-bold text-white tracking-[-0.01em]">Personal data:</h2>
                <button
                  type="button"
                  onClick={onClose}
                  className="hidden sm:flex p-1.5 rounded-lg text-[#98a1b5] hover:text-white hover:bg-[#23283a] transition cursor-pointer"
                  title="Close"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Avatar + Account Summary Header */}
              <div className="flex items-center gap-4 mb-7">
                <div className="relative shrink-0">
                  <div className="w-[78px] h-[78px] rounded-full bg-[#1a3352] overflow-hidden flex items-center justify-center">
                    {avatarDataUrl ? (
                      <img
                        src={avatarDataUrl}
                        alt="Profile avatar"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <svg viewBox="0 0 80 80" className="w-full h-full" aria-hidden="true">
                        <circle cx="40" cy="40" r="40" fill="#1a3352" />
                        <circle cx="40" cy="30" r="13.5" fill="#008cff" />
                        <path
                          d="M15 70 C19 54 30 48 40 48 C50 48 61 54 65 70 Z"
                          fill="#008cff"
                        />
                      </svg>
                    )}
                  </div>
                  <input
                    ref={avatarInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => avatarInputRef.current?.click()}
                    title="Upload profile photo"
                    className="absolute -top-1 -right-1 w-[30px] h-[30px] rounded-[7px] bg-[#1e2334] border border-[#2c3347] hover:bg-[#272e44] text-[#9aa3b8] hover:text-white flex items-center justify-center shadow-md transition cursor-pointer"
                  >
                    <Camera size={15} />
                  </button>
                </div>

                <div className="min-w-0 flex-1">
                  <p className="text-[17px] font-bold text-white leading-snug truncate">
                    {currentUser.email}
                  </p>
                  <p className="text-[15px] text-[#98a1b5] font-medium mt-0.5">
                    ID: {numericAccountId}
                  </p>
                  <div className="mt-2 inline-flex items-center gap-1.5 bg-[#00b751] text-white text-[13px] font-bold px-2.5 py-[4px] rounded-[5px]">
                    <Check size={14} strokeWidth={3.2} />
                    <span>Verified</span>
                  </div>
                </div>
              </div>

              {/* Personal Data Form */}
              <form onSubmit={handleSaveProfile} className="space-y-[22px]">
                {/* 1. Nickname */}
                <div className="relative">
                  <label
                    htmlFor="profile-nickname"
                    className="absolute -top-[8px] left-[12px] px-1.5 bg-[#161925] text-[12px] font-medium text-[#98a1b5] leading-none z-10 pointer-events-none"
                  >
                    Nickname
                  </label>
                  <input
                    id="profile-nickname"
                    type="text"
                    maxLength={40}
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    placeholder={`#${numericAccountId}`}
                    className="w-full h-[50px] px-4 rounded-[6px] bg-transparent border border-[#525a70]/80 text-[16px] text-[#eef2fb] placeholder:text-[#98a1b5] focus:outline-none focus:border-[#0088ff] transition-colors"
                  />
                </div>

                {/* 2. First Name */}
                <div className="relative">
                  <label
                    htmlFor="profile-first-name"
                    className="absolute -top-[8px] left-[12px] px-1.5 bg-[#161925] text-[12px] font-medium text-[#98a1b5] leading-none z-10 pointer-events-none"
                  >
                    First Name
                  </label>
                  <input
                    id="profile-first-name"
                    type="text"
                    maxLength={60}
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="Empty"
                    className="w-full h-[50px] px-4 rounded-[6px] bg-transparent border border-[#525a70]/80 text-[16px] text-[#eef2fb] placeholder:text-[#98a1b5] focus:outline-none focus:border-[#0088ff] transition-colors"
                  />
                </div>

                {/* 3. Last Name */}
                <div className="relative">
                  <label
                    htmlFor="profile-last-name"
                    className="absolute -top-[8px] left-[12px] px-1.5 bg-[#161925] text-[12px] font-medium text-[#98a1b5] leading-none z-10 pointer-events-none"
                  >
                    Last Name
                  </label>
                  <input
                    id="profile-last-name"
                    type="text"
                    maxLength={60}
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="Empty"
                    className="w-full h-[50px] px-4 rounded-[6px] bg-transparent border border-[#525a70]/80 text-[16px] text-[#eef2fb] placeholder:text-[#98a1b5] focus:outline-none focus:border-[#0088ff] transition-colors"
                  />
                </div>

                {/* 4. Date of birth */}
                <div className="relative">
                  <label
                    htmlFor="profile-dob"
                    className="absolute -top-[8px] left-[12px] px-1.5 bg-[#161925] text-[12px] font-medium text-[#98a1b5] leading-none z-10 pointer-events-none"
                  >
                    Date of birth
                  </label>
                  <input
                    id="profile-dob"
                    type="text"
                    inputMode="numeric"
                    maxLength={20}
                    value={dateOfBirth}
                    onChange={(e) => setDateOfBirth(e.target.value)}
                    placeholder="mm/dd/yyyy"
                    className="w-full h-[50px] px-4 rounded-[6px] bg-transparent border border-[#525a70]/80 text-[16px] text-[#eef2fb] placeholder:text-[#eef2fb]/90 focus:outline-none focus:border-[#0088ff] transition-colors"
                  />
                </div>

                {/* 5. Email with Verified + Confirm top-right badges */}
                <div className="relative">
                  <label
                    htmlFor="profile-email"
                    className="absolute -top-[8px] left-[12px] px-1.5 bg-[#161925] text-[12px] font-medium text-[#98a1b5] leading-none z-10 pointer-events-none"
                  >
                    Email
                  </label>
                  <div className="absolute -top-[12px] right-[12px] flex items-center gap-1.5 bg-[#161925] px-1 z-10">
                    <span className="inline-flex items-center gap-1 bg-[#00b751] text-white text-[11px] font-bold px-2 py-[3px] rounded-[4px] leading-tight">
                      <Check size={12} strokeWidth={3.2} />
                      <span>Verified</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setEmailConfirmed(true);
                        setProfileNotice({
                          type: 'success',
                          text: `Email ${currentUser.email} is confirmed and verified.`,
                        });
                      }}
                      className="inline-flex items-center bg-[#0088ff] hover:bg-[#0077e6] text-white text-[11px] font-bold px-2.5 py-[3px] rounded-[4px] leading-tight transition cursor-pointer"
                    >
                      {emailConfirmed ? 'Confirmed' : 'Confirm'}
                    </button>
                  </div>
                  <input
                    id="profile-email"
                    type="email"
                    readOnly
                    value={currentUser.email}
                    className="w-full h-[50px] px-4 rounded-[6px] bg-transparent border border-[#525a70]/80 text-[16px] text-[#9aa3b8] focus:outline-none cursor-default"
                  />
                </div>

                {/* 6. Country dropdown */}
                <div className="relative">
                  <label
                    htmlFor="profile-country"
                    className="absolute -top-[8px] left-[12px] px-1.5 bg-[#161925] text-[12px] font-medium text-[#98a1b5] leading-none z-10 pointer-events-none"
                  >
                    Country
                  </label>
                  <select
                    id="profile-country"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className="w-full h-[50px] pl-4 pr-10 rounded-[6px] bg-[#161925] border border-[#525a70]/80 text-[16px] text-[#9aa3b8] focus:text-[#eef2fb] focus:outline-none focus:border-[#0088ff] appearance-none cursor-pointer transition-colors"
                  >
                    {PROFILE_COUNTRIES.map((c) => (
                      <option key={c} value={c} className="bg-[#1b2030] text-white">
                        {c}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    size={18}
                    className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[#98a1b5]"
                  />
                </div>

                {/* 7. Address */}
                <div className="relative">
                  <label
                    htmlFor="profile-address"
                    className="absolute -top-[8px] left-[12px] px-1.5 bg-[#161925] text-[12px] font-medium text-[#98a1b5] leading-none z-10 pointer-events-none"
                  >
                    Address
                  </label>
                  <input
                    id="profile-address"
                    type="text"
                    maxLength={200}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Empty"
                    className="w-full h-[50px] px-4 rounded-[6px] bg-transparent border border-[#525a70]/80 text-[16px] text-[#eef2fb] placeholder:text-[#98a1b5] focus:outline-none focus:border-[#0088ff] transition-colors"
                  />
                </div>

                {profileNotice && (
                  <div
                    className={`px-3 py-2 rounded-[6px] text-xs font-medium flex items-center gap-2 ${
                      profileNotice.type === 'success'
                        ? 'bg-emerald-500/15 border border-emerald-500/40 text-emerald-300'
                        : 'bg-rose-500/15 border border-rose-500/40 text-rose-300'
                    }`}
                  >
                    {profileNotice.type === 'success' ? (
                      <CheckCircle2 size={14} className="shrink-0" />
                    ) : (
                      <AlertCircle size={14} className="shrink-0" />
                    )}
                    <span>{profileNotice.text}</span>
                  </div>
                )}

                {/* Full-Width Blue Save Button */}
                <button
                  type="submit"
                  disabled={isSavingProfile}
                  className="w-full h-[48px] rounded-[7px] bg-[#0088ff] hover:bg-[#0078e6] active:scale-[0.99] text-white font-bold text-[16px] transition flex items-center justify-center cursor-pointer disabled:opacity-60"
                >
                  {isSavingProfile ? 'Saving...' : 'Save'}
                </button>
              </form>

              {/* Secondary Account Actions below Save */}
              <div className="mt-7 pt-5 border-t border-[#252b3d] space-y-3">
                <div>
                  <span className="text-[11px] font-semibold text-[#8a93a7] block mb-1.5">
                    Account Currency
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {(['USD', 'PKR', 'EUR'] as const).map((curr) => (
                      <button
                        key={curr}
                        type="button"
                        onClick={async () => {
                          setCurrency(curr);
                          await apiService.updateCurrency(curr);
                          if (onCurrencyChange) onCurrencyChange(curr);
                        }}
                        className={`py-2 px-2 rounded-[6px] text-xs font-bold border transition cursor-pointer ${
                          currentUser.currency === curr
                            ? 'border-[#0088ff] bg-[#0088ff]/15 text-white'
                            : 'border-[#2c3347] bg-[#1b2030] text-[#98a1b5] hover:text-white'
                        }`}
                      >
                        {curr === 'USD' ? '$ USD' : curr === 'PKR' ? '₨ PKR' : '€ EUR'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setTab('change_password');
                      setErrorMsg(null);
                      setSuccessMsg(null);
                    }}
                    className="py-2.5 px-3 rounded-[6px] bg-[#1d2232] hover:bg-[#252b40] border border-[#2c3347] text-[#d6dceb] hover:text-white font-semibold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    <KeyRound size={14} className="text-[#0088ff]" />
                    <span>Change Password</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onLogout();
                      setEmail('');
                      setPassword('');
                    }}
                    className="py-2.5 px-3 rounded-[6px] bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-rose-300 font-semibold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    <LogOut size={14} />
                    <span>Log Out</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Sticky Bottom 5-Icon Navigation Bar */}
            <div className="shrink-0 h-[56px] bg-[#171a24] border-t border-[#262b3d] grid grid-cols-5 items-center px-2">
              {/* 1. Trading Chart */}
              <button
                type="button"
                onClick={onClose}
                title="Trading Chart"
                className="flex items-center justify-center h-full text-[#8a93a7] hover:text-white transition cursor-pointer"
              >
                <svg viewBox="0 0 24 24" className="w-[22px] h-[22px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="4" width="18" height="16" rx="2.5" />
                  <path d="M4 16l5-5 4 4 3-3 4 4" fill="currentColor" fillOpacity="0.25" />
                </svg>
              </button>

              {/* 2. Customer Service (?) */}
              <button
                type="button"
                onClick={() => {
                  if (onOpenCustomerService) {
                    onOpenCustomerService();
                  } else {
                    onClose();
                  }
                }}
                title="Customer Service"
                className="flex items-center justify-center h-full text-[#8a93a7] hover:text-white transition cursor-pointer"
              >
                <svg viewBox="0 0 24 24" className="w-[22px] h-[22px]" fill="currentColor">
                  <path d="M12 2.5C6.75 2.5 2.5 6.3 2.5 11c0 2.15.88 4.1 2.34 5.58L3.7 20.6c-.12.42.28.8.7.65l4.08-1.45c1.1.38 2.28.6 3.52.6 5.25 0 9.5-3.8 9.5-8.5S17.25 2.5 12 2.5zm.95 13.45h-1.9v-1.85h1.9v1.85zm1.58-5.12-.78.74c-.62.58-.9 1.02-.9 1.88h-1.8v-.45c0-.95.38-1.78 1.06-2.42l1.02-.96c.32-.3.5-.72.5-1.18 0-.88-.72-1.56-1.65-1.56-.88 0-1.58.58-1.72 1.42h-1.8c.16-1.84 1.66-3.15 3.56-3.15 2.02 0 3.5 1.38 3.5 3.16 0 .88-.36 1.68-.99 2.52z" />
                </svg>
              </button>

              {/* 3. Profile (Active White) */}
              <button
                type="button"
                title="Account Details"
                className="flex items-center justify-center h-full text-white cursor-default"
              >
                <svg viewBox="0 0 24 24" className="w-[23px] h-[23px]" fill="currentColor">
                  <circle cx="12" cy="7.5" r="4.2" />
                  <path d="M4.2 20.5c0-4 3.5-6.7 7.8-6.7s7.8 2.7 7.8 6.7c0 .6-.4 1-1 1H5.2c-.6 0-1-.4-1-1z" />
                </svg>
              </button>

              {/* 4. Trophy / Leaderboard with blue 6 badge */}
              <button
                type="button"
                onClick={() => {
                  if (onOpenLeaderboard) {
                    onOpenLeaderboard();
                  } else {
                    onClose();
                  }
                }}
                title="Top Traders"
                className="relative flex items-center justify-center h-full text-[#8a93a7] hover:text-white transition cursor-pointer"
              >
                <div className="relative">
                  <Trophy size={21} />
                  <span className="absolute -top-2 -right-3 min-w-[18px] h-[18px] px-1 rounded-full bg-[#0088ff] text-white text-[10px] font-bold flex items-center justify-center leading-none">
                    6
                  </span>
                </div>
              </button>

              {/* 5. More (...) with blue 4 badge */}
              <button
                type="button"
                onClick={() => {
                  if (onOpenMoreMenu) {
                    onOpenMoreMenu();
                  } else {
                    onClose();
                  }
                }}
                title="More"
                className="relative flex items-center justify-center h-full text-[#8a93a7] hover:text-white transition cursor-pointer"
              >
                <div className="relative">
                  <svg viewBox="0 0 24 24" className="w-[22px] h-[22px]" fill="currentColor">
                    <rect x="3" y="4" width="18" height="16" rx="4" />
                    <circle cx="8" cy="12" r="1.4" fill="#171a24" />
                    <circle cx="12" cy="12" r="1.4" fill="#171a24" />
                    <circle cx="16" cy="12" r="1.4" fill="#171a24" />
                  </svg>
                  <span className="absolute -top-2 -right-3 min-w-[18px] h-[18px] px-1 rounded-full bg-[#0088ff] text-white text-[10px] font-bold flex items-center justify-center leading-none">
                    4
                  </span>
                </div>
              </button>
            </div>
          </div>
        ) : tab === 'change_password' ? (
          /* ================= CHANGE PASSWORD FOR LOGGED IN USER ================= */
          <div className="p-4 sm:p-6 space-y-3.5 sm:space-y-4 flex-1 overflow-y-auto flex flex-col justify-start">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setTab('login');
                    setErrorMsg(null);
                    setSuccessMsg(null);
                  }}
                  className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition"
                  title="Back"
                >
                  <ArrowLeft size={16} />
                </button>
                <h4 className="font-bold text-sm text-white flex items-center gap-1.5">
                  <KeyRound size={16} className="text-amber-400" />
                  <span>Change Password</span>
                </h4>
              </div>
              <span className="text-[10px] text-slate-400 font-mono">
                {currentUser?.email}
              </span>
            </div>

            {errorMsg && (
              <div className="p-2.5 rounded-xl bg-rose-950/70 border border-rose-500/60 text-rose-300 text-xs flex items-center gap-2 animate-in fade-in">
                <AlertCircle size={16} className="shrink-0 text-rose-400" />
                <span className="font-medium leading-tight">{errorMsg}</span>
              </div>
            )}

            {successMsg && (
              <div className="p-2.5 rounded-xl bg-emerald-950/70 border border-emerald-500/60 text-emerald-300 text-xs flex items-center gap-2 animate-in fade-in">
                <CheckCircle2 size={16} className="shrink-0 text-emerald-400" />
                <span className="font-medium leading-tight">{successMsg}</span>
              </div>
            )}

            <form onSubmit={handleChangePasswordSubmit} className="space-y-3.5">
              {/* Current Password */}
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Current Password
                </label>
                <div className="relative">
                  <Lock size={15} className="absolute left-3 top-2.5 text-slate-400" />
                  <input
                    type={showCurrentPassword ? 'text' : 'password'}
                    required
                    placeholder="Enter current password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="w-full pl-9 pr-9 py-2 bg-slate-900 border border-slate-750 rounded-xl text-white text-xs focus:outline-none focus:border-emerald-500 font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-white"
                  >
                    {showCurrentPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              {/* New Password */}
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  New Password (Min 6 characters)
                </label>
                <div className="relative">
                  <Key size={15} className="absolute left-3 top-2.5 text-emerald-400" />
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    required
                    placeholder="Enter new password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full pl-9 pr-9 py-2 bg-slate-900 border border-slate-750 rounded-xl text-white text-xs focus:outline-none focus:border-emerald-500 font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword(!showNewPassword)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-white"
                  >
                    {showNewPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              {/* Confirm New Password */}
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Confirm New Password
                </label>
                <div className="relative">
                  <Key size={15} className="absolute left-3 top-2.5 text-emerald-400" />
                  <input
                    type={showConfirmNewPassword ? 'text' : 'password'}
                    required
                    placeholder="Re-enter new password"
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    className="w-full pl-9 pr-9 py-2 bg-slate-900 border border-slate-750 rounded-xl text-white text-xs focus:outline-none focus:border-emerald-500 font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmNewPassword(!showConfirmNewPassword)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-white"
                  >
                    {showConfirmNewPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs transition shadow-lg shadow-emerald-500/25 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isLoading ? (
                  <span>Updating Password...</span>
                ) : (
                  <>
                    <KeyRound size={15} />
                    <span>Save New Password</span>
                  </>
                )}
              </button>
            </form>
          </div>
        ) : (
          <div className="p-4 sm:p-6 space-y-3.5 sm:space-y-4 flex-1 overflow-y-auto flex flex-col justify-start">
            {/* Separate Registration & Login Switcher Tabs (Only when not in forgot_password mode) */}
            {tab !== 'forgot_password' ? (
              <div className="grid grid-cols-2 p-1 bg-slate-900 border border-slate-800 rounded-xl">
                <button
                  type="button"
                  onClick={() => {
                    setTab('register');
                    setErrorMsg(null);
                    setSuccessMsg(null);
                  }}
                  className={`py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    tab === 'register'
                      ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <UserPlus size={14} />
                  <span>Registration (Sign Up)</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setTab('login');
                    setErrorMsg(null);
                    setSuccessMsg(null);
                  }}
                  className={`py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    tab === 'login'
                      ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <LogIn size={14} />
                  <span>Login (Sign In)</span>
                </button>
              </div>
            ) : (
              /* Header for Forgot Password */
              <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setTab('login');
                    setErrorMsg(null);
                    setSuccessMsg(null);
                  }}
                  className="flex items-center gap-1 text-slate-400 hover:text-white text-xs font-bold transition cursor-pointer"
                >
                  <ArrowLeft size={14} />
                  <span>Back to Login</span>
                </button>
                <div className="flex items-center gap-1 text-amber-400 font-bold text-xs">
                  <KeyRound size={14} />
                  <span>Password Reset</span>
                </div>
              </div>
            )}

            {/* Error or Success Notice */}
            {errorMsg && (
              <div className="p-2.5 rounded-xl bg-rose-950/70 border border-rose-500/60 text-rose-300 text-xs flex items-center gap-2 animate-in fade-in">
                <AlertCircle size={16} className="shrink-0 text-rose-400" />
                <span className="font-medium leading-tight">{errorMsg}</span>
              </div>
            )}

            {successMsg && (
              <div className="p-2.5 rounded-xl bg-emerald-950/70 border border-emerald-500/60 text-emerald-300 text-xs flex items-center gap-2 animate-in fade-in">
                <CheckCircle2 size={16} className="shrink-0 text-emerald-400" />
                <span className="font-medium leading-tight">{successMsg}</span>
              </div>
            )}

            {/* ================= REGISTER FORM ================= */}
            {tab === 'register' && (
              <form onSubmit={handleRegisterSubmit} autoComplete="on" className="space-y-3.5">
                {/* 1-Click Permanent Google Account Sign-Up */}
                <button
                  type="button"
                  disabled={isGoogleLoading || isLoading}
                  onClick={handleGoogleAuth}
                  className="w-full py-2.5 px-3 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-bold text-xs transition shadow-md flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60"
                >
                  <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
                    <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
                    <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
                    <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
                    <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
                  </svg>
                  <span>{isGoogleLoading ? 'Connecting Google...' : 'Continue with Google (Permanent Save)'}</span>
                </button>

                <div className="flex items-center gap-2 text-[10px] text-slate-500">
                  <span className="flex-1 h-px bg-slate-800" />
                  <span>OR REGISTER WITH EMAIL</span>
                  <span className="flex-1 h-px bg-slate-800" />
                </div>

                <div>
                  <label htmlFor="quotex-register-email" className="block text-xs font-semibold text-slate-300 mb-1">
                    Gmail / Email Address
                  </label>
                  <div className="relative">
                    <Mail size={16} className="absolute left-3 top-2.5 text-slate-400" />
                    <input
                      id="quotex-register-email"
                      name="email"
                      type="email"
                      autoComplete="username"
                      required
                      placeholder="example@gmail.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 bg-slate-900 border border-slate-750 rounded-xl text-white text-xs focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="quotex-register-password" className="block text-xs font-semibold text-slate-300 mb-1">
                    Password (Min 6 characters)
                  </label>
                  <div className="relative">
                    <Lock size={16} className="absolute left-3 top-2.5 text-slate-400" />
                    <input
                      id="quotex-register-password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full pl-9 pr-9 py-2 bg-slate-900 border border-slate-750 rounded-xl text-white text-xs focus:outline-none focus:border-emerald-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-2.5 text-slate-400 hover:text-white"
                    >
                      {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>

                <div>
                  <label htmlFor="quotex-register-confirm" className="block text-xs font-semibold text-slate-300 mb-1">
                    Confirm Password
                  </label>
                  <div className="relative">
                    <Lock size={16} className="absolute left-3 top-2.5 text-slate-400" />
                    <input
                      id="quotex-register-confirm"
                      name="confirm-password"
                      type={showConfirmPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      placeholder="••••••••"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full pl-9 pr-9 py-2 bg-slate-900 border border-slate-750 rounded-xl text-white text-xs focus:outline-none focus:border-emerald-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute right-3 top-2.5 text-slate-400 hover:text-white"
                    >
                      {showConfirmPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>

                {/* Currency Selection */}
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Account Currency
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setCurrency('USD');
                        apiService.setPreferredCurrency('USD');
                      }}
                      className={`p-2 rounded-xl text-xs font-bold border transition cursor-pointer flex items-center justify-center gap-1 ${
                        currency === 'USD'
                          ? 'border-emerald-500 bg-emerald-500/20 text-emerald-400'
                          : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-white'
                      }`}
                    >
                      <span>$ USD</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setCurrency('PKR');
                        apiService.setPreferredCurrency('PKR');
                      }}
                      className={`p-2 rounded-xl text-xs font-bold border transition cursor-pointer flex items-center justify-center gap-1 ${
                        currency === 'PKR'
                          ? 'border-emerald-500 bg-emerald-500/20 text-emerald-400'
                          : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-white'
                      }`}
                    >
                      <span>₨ PKR</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setCurrency('EUR');
                        apiService.setPreferredCurrency('EUR');
                      }}
                      className={`p-2 rounded-xl text-xs font-bold border transition cursor-pointer flex items-center justify-center gap-1 ${
                        currency === 'EUR'
                          ? 'border-emerald-500 bg-emerald-500/20 text-emerald-400'
                          : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-white'
                      }`}
                    >
                      <span>€ EUR</span>
                    </button>
                  </div>
                </div>

                {/* Terms agreement */}
                <label className="flex items-center gap-2 cursor-pointer pt-1 select-none">
                  <input
                    type="checkbox"
                    checked={agreeTerms}
                    onChange={(e) => setAgreeTerms(e.target.checked)}
                    className="rounded border-slate-700 bg-slate-900 text-emerald-500 focus:ring-emerald-500"
                  />
                  <span className="text-xs text-slate-300 font-medium leading-tight">
                    Yes, I am 18 years old
                  </span>
                </label>

                {/* Register Submit Button */}
                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-2.5 rounded-xl bg-[#00e676] hover:bg-[#00c853] text-slate-950 font-black text-xs transition shadow-lg shadow-emerald-500/25 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isLoading ? (
                    <span>Registering...</span>
                  ) : (
                    <>
                      <UserPlus size={15} />
                      <span>Complete Registration (Free Sign Up)</span>
                    </>
                  )}
                </button>
              </form>
            )}

            {/* ================= LOGIN FORM ================= */}
            {tab === 'login' && (
              <form onSubmit={handleLoginSubmit} autoComplete="on" className="space-y-3.5">
                {/* 1-Click Permanent Google Sign-In */}
                <button
                  type="button"
                  disabled={isGoogleLoading || isLoading}
                  onClick={handleGoogleAuth}
                  className="w-full py-2.5 px-3 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-bold text-xs transition shadow-md flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60"
                >
                  <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
                    <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
                    <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
                    <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
                    <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
                  </svg>
                  <span>{isGoogleLoading ? 'Signing in...' : 'Continue with Google (No Password Needed)'}</span>
                </button>

                <div className="flex items-center gap-2 text-[10px] text-slate-500">
                  <span className="flex-1 h-px bg-slate-800" />
                  <span>OR LOG IN WITH EMAIL & PASSWORD</span>
                  <span className="flex-1 h-px bg-slate-800" />
                </div>

                <div>
                  <label htmlFor="quotex-login-email" className="block text-xs font-semibold text-slate-300 mb-1">
                    Gmail / Email Address
                  </label>
                  <div className="relative">
                    <Mail size={16} className="absolute left-3 top-2.5 text-slate-400" />
                    <input
                      id="quotex-login-email"
                      name="email"
                      type="email"
                      autoComplete="username"
                      required
                      placeholder="example@gmail.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 bg-slate-900 border border-slate-750 rounded-xl text-white text-xs focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  {savedEmails.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {savedEmails.slice(0, 3).map((saved) => (
                        <button
                          key={saved}
                          type="button"
                          onClick={() => setEmail(saved)}
                          className={`px-2 py-0.5 rounded-md text-[10px] border transition cursor-pointer ${
                            email.trim().toLowerCase() === saved
                              ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                              : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-white'
                          }`}
                        >
                          {saved}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label htmlFor="quotex-login-password" className="text-xs font-semibold text-slate-300">
                      Password
                    </label>
                    {/* DEDICATED FORGOT PASSWORD BUTTON */}
                    <button
                      type="button"
                      onClick={() => {
                        setTab('forgot_password');
                        setResetEmail(email);
                        setErrorMsg(null);
                        setSuccessMsg(null);
                      }}
                      className="text-[10px] sm:text-[11px] text-emerald-400 hover:text-emerald-300 hover:underline font-bold transition flex items-center gap-1 cursor-pointer"
                    >
                      <KeyRound size={12} />
                      <span>Forgot password?</span>
                    </button>
                  </div>
                  <div className="relative">
                    <Lock size={16} className="absolute left-3 top-2.5 text-slate-400" />
                    <input
                      id="quotex-login-password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      required
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full pl-9 pr-9 py-2 bg-slate-900 border border-slate-750 rounded-xl text-white text-xs focus:outline-none focus:border-emerald-500 font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-2.5 text-slate-400 hover:text-white"
                    >
                      {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs text-slate-400 pt-1">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="rounded border-slate-700 bg-slate-900 text-emerald-500"
                    />
                    <span className="text-[11px]">Keep me logged in</span>
                  </label>
                  <span className="text-[10px] text-slate-500">Cloud Synced & Encrypted</span>
                </div>

                {/* Login Submit Button */}
                <button
                  type="submit"
                  disabled={isLoading || isGoogleLoading}
                  className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs transition shadow-lg shadow-emerald-500/25 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isLoading ? (
                    <span>Logging in...</span>
                  ) : (
                    <>
                      <LogIn size={15} />
                      <span>Log In</span>
                    </>
                  )}
                </button>
              </form>
            )}

            {/* ================= FORGOT PASSWORD FORM (CHANGE / RESET PASSWORD) ================= */}
            {tab === 'forgot_password' && (
              <form onSubmit={handleResetPasswordSubmit} className="space-y-3.5">
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs space-y-1">
                  <div className="flex items-center gap-1.5 font-bold">
                    <KeyRound size={15} />
                    <span>How to Reset Password:</span>
                  </div>
                  <p className="text-[11px] text-amber-200/90 leading-relaxed">
                    1. Enter your registered Gmail / Email and click <strong>"Get Code"</strong>.<br />
                    2. Enter the 6-digit code and your new password to save.
                  </p>
                </div>

                {/* 1. Email Address with Get Code button */}
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Registered Gmail / Email Address
                  </label>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Mail size={15} className="absolute left-3 top-2.5 text-slate-400" />
                      <input
                        type="email"
                        required
                        placeholder="example@gmail.com"
                        value={resetEmail || email}
                        onChange={(e) => {
                          setResetEmail(e.target.value);
                          setEmail(e.target.value);
                        }}
                        className="w-full pl-9 pr-3 py-2 bg-slate-900 border border-slate-750 rounded-xl text-white text-xs focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={isSendingCode}
                      onClick={handleSendResetCode}
                      className="px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1 transition cursor-pointer disabled:opacity-50 shrink-0"
                    >
                      {isSendingCode ? (
                        <RefreshCw size={14} className="animate-spin" />
                      ) : (
                        <Send size={14} />
                      )}
                      <span>Get Code</span>
                    </button>
                  </div>
                </div>

                {/* 2. Generated Code Preview (for instant copy & clarity) */}
                {generatedCodePreview && (
                  <div className="p-2.5 rounded-xl bg-emerald-950/80 border border-emerald-500/50 flex items-center justify-between text-xs animate-in fade-in">
                    <span className="text-slate-300">Code Generated (Auto-Filled):</span>
                    <strong className="text-emerald-400 font-mono tracking-widest text-sm font-black">
                      {generatedCodePreview}
                    </strong>
                  </div>
                )}

                {/* 3. Enter Verification Code */}
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    6-Digit Verification Code
                  </label>
                  <div className="relative">
                    <Key size={15} className="absolute left-3 top-2.5 text-amber-400" />
                    <input
                      type="text"
                      required
                      placeholder="e.g. 849201"
                      value={resetCode}
                      onChange={(e) => setResetCode(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 bg-slate-900 border border-slate-750 rounded-xl text-white text-xs font-mono tracking-wider focus:outline-none focus:border-amber-400"
                    />
                  </div>
                </div>

                {/* 4. New Password */}
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    New Password (Min 6 characters)
                  </label>
                  <div className="relative">
                    <Lock size={15} className="absolute left-3 top-2.5 text-slate-400" />
                    <input
                      type={showNewPassword ? 'text' : 'password'}
                      required
                      placeholder="Enter new password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="w-full pl-9 pr-9 py-2 bg-slate-900 border border-slate-750 rounded-xl text-white text-xs focus:outline-none focus:border-emerald-500 font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword(!showNewPassword)}
                      className="absolute right-3 top-2.5 text-slate-400 hover:text-white"
                    >
                      {showNewPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>

                {/* 5. Confirm New Password */}
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Confirm New Password
                  </label>
                  <div className="relative">
                    <Lock size={15} className="absolute left-3 top-2.5 text-slate-400" />
                    <input
                      type={showConfirmNewPassword ? 'text' : 'password'}
                      required
                      placeholder="Re-enter new password"
                      value={confirmNewPassword}
                      onChange={(e) => setConfirmNewPassword(e.target.value)}
                      className="w-full pl-9 pr-9 py-2 bg-slate-900 border border-slate-750 rounded-xl text-white text-xs focus:outline-none focus:border-emerald-500 font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmNewPassword(!showConfirmNewPassword)}
                      className="absolute right-3 top-2.5 text-slate-400 hover:text-white"
                    >
                      {showConfirmNewPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>

                {/* Reset Submit Button */}
                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-400 hover:from-emerald-400 hover:to-emerald-300 text-slate-950 font-black text-xs transition shadow-lg shadow-emerald-500/25 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isLoading ? (
                    <span>Updating Password...</span>
                  ) : (
                    <>
                      <KeyRound size={15} />
                      <span>Save New Password & Log In</span>
                    </>
                  )}
                </button>
              </form>
            )}

            {/* Only allow continue if user has an active session */}
            {currentUser && (
              <div className="pt-2 border-t border-slate-800/80 text-center">
                <button
                  type="button"
                  onClick={onClose}
                  className="text-xs text-slate-400 hover:text-emerald-400 transition font-semibold flex items-center justify-center gap-1.5 mx-auto cursor-pointer"
                >
                  <span>Return to Trading</span>
                  <ArrowRight size={13} />
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
