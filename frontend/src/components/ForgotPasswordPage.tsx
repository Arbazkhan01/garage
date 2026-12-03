import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, KeyRound, Lock, CheckCircle, AlertCircle, ArrowRight, ArrowLeft } from 'lucide-react';
import { AuthService } from '../services/authService';
import { errorMessage } from '../services/apiClient';
import { BRAND_INFO } from '../data/automotiveData';

const INPUT = 'w-full pl-10 pr-4 py-3 rounded-xl bg-black/40 border border-white/10 text-white placeholder-neutral-600 focus:outline-none focus:border-[#ff5500]';
const LABEL = 'block font-tech uppercase tracking-wider text-neutral-400 text-xs';
const ICON = 'w-4 h-4 text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2';
const BUTTON = 'w-full py-3.5 rounded-xl bg-[#ff5500] hover:bg-[#ff6611] disabled:opacity-60 text-white font-tech font-bold uppercase tracking-wider flex items-center justify-center gap-2';

/** Forgot password: the server emails a 6-digit code, checks it, and only then allows a new password. */
export const ForgotPasswordPage: React.FC = () => {
  const navigate = useNavigate();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [identifier, setIdentifier] = useState('');
  const [challenge, setChallenge] = useState('');
  const [otp, setOtp] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errorText, setErrorText] = useState('');
  const [successText, setSuccessText] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const run = async (work: () => Promise<void>) => {
    setErrorText('');
    setIsLoading(true);
    try {
      await work();
    } catch (err) {
      setErrorText(errorMessage(err));
    } finally {
      setIsLoading(false);
    }
  };

  const sendCode = () => run(async () => {
    const res = await AuthService.requestPasswordReset(identifier.trim());
    setChallenge(res.challenge);
    setOtp('');
    setStep(2);
    setSuccessText(`If this account exists, we have emailed a 6-digit code to its email address. It expires in ${res.expiresInMinutes} minutes.`);
  });

  const handleSendCode = (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier.trim()) {
      setErrorText('Please enter your registered email address or mobile number.');
      return;
    }
    void sendCode();
  };

  const handleVerifyCode = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(otp.trim())) {
      setErrorText('Please enter the 6-digit code from the email.');
      return;
    }
    void run(async () => {
      setResetToken(await AuthService.verifyResetCode(challenge, otp.trim()));
      setStep(3);
      setSuccessText('Code confirmed. Choose a new password.');
    });
  };

  const handleResetPassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      setErrorText('Password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorText('Passwords do not match.');
      return;
    }
    void run(async () => {
      await AuthService.resetPassword(resetToken, newPassword);
      setSuccessText('Password changed. You can now sign in with your new password.');
      setTimeout(() => navigate('/login'), 1500);
    });
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <h1 className="text-3xl text-white">Account Recovery</h1>
          <p className="text-xs text-neutral-400">
            Regain access to your {BRAND_INFO.shortName} vehicle garage & service records.
          </p>
        </div>

        <div className="bg-[#141416] border border-white/10 rounded-2xl p-7 sm:p-10 space-y-5 text-xs">
          {errorText && (
            <div role="alert" className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorText}</span>
            </div>
          )}

          {successText && !errorText && (
            <div role="status" className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-start gap-2.5">
              <CheckCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{successText}</span>
            </div>
          )}

          {step === 1 && (
            <form onSubmit={handleSendCode} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="forgotpassword-registered-email-or-phone" className={LABEL}>Registered Email or Phone</label>
                <div className="relative">
                  <Mail className={ICON} />
                  <input id="forgotpassword-registered-email-or-phone" type="text" autoComplete="username"
                    value={identifier} onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="you@example.com or +91 98xxx xxxxx" className={INPUT} />
                </div>
                <span className="text-[10px] text-neutral-500 block">The code is sent to the email address on your account.</span>
              </div>
              <button type="submit" disabled={isLoading} className={BUTTON}>
                {isLoading ? 'Sending code...' : 'Email me a code'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          {step === 2 && (
            <form onSubmit={handleVerifyCode} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="forgotpassword-enter-6-digit-otp-code" className={LABEL}>6-digit code</label>
                <div className="relative">
                  <KeyRound className={ICON} />
                  <input id="forgotpassword-enter-6-digit-otp-code" type="text" inputMode="numeric" autoComplete="one-time-code"
                    maxLength={6} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                    placeholder="••••••" className={`${INPUT} font-mono tracking-widest text-center text-base`} />
                </div>
              </div>
              <button type="submit" disabled={isLoading} className={BUTTON}>
                {isLoading ? 'Checking...' : 'Verify code'}
                <ArrowRight className="w-4 h-4" />
              </button>
              <button type="button" disabled={isLoading} onClick={() => void sendCode()}
                className="w-full text-center text-neutral-400 hover:text-white disabled:opacity-60">
                Didn't get it? Send a new code
              </button>
            </form>
          )}

          {step === 3 && (
            <form onSubmit={handleResetPassword} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="forgotpassword-new-security-password" className={LABEL}>New password</label>
                <div className="relative">
                  <Lock className={ICON} />
                  <input id="forgotpassword-new-security-password" type="password" autoComplete="new-password"
                    value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Min 6 characters" className={INPUT} />
                </div>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="forgotpassword-confirm-new-password" className={LABEL}>Confirm new password</label>
                <div className="relative">
                  <Lock className={ICON} />
                  <input id="forgotpassword-confirm-new-password" type="password" autoComplete="new-password"
                    value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Re-type new password" className={INPUT} />
                </div>
              </div>
              <button type="submit" disabled={isLoading} className={BUTTON}>
                {isLoading ? 'Saving...' : 'Save new password'}
                <CheckCircle className="w-4 h-4" />
              </button>
            </form>
          )}

          <div className="pt-2 text-center">
            <Link to="/login" className="inline-flex items-center gap-1.5 text-neutral-400 hover:text-white text-xs">
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Sign In</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
