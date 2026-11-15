// Sign-in, sign-up, password reset, sign-out and reacting to session changes.
import { $ } from './utils.js';
import { state } from './state.js';
import { supabaseClient } from './supabase.js';
import { loadCategories, loadTransactions, loadTrips } from './data.js';
import { closeModal, openModal, setupModal } from './modal.js';
import { currentScreenName, screenOrder, setLoading, setSignedInLayout, showScreen } from './navigation.js';
import { renderAll } from './render.js';

const authModal = $('#auth-modal');
const authForm = $('#auth-form');
const message = text => { $('#auth-message').textContent = text; };

// The modal has three modes: sign in, create an account, and choose a new password.
const modes = {
  'sign-in': { title: 'Sign in', submit: 'Sign in', switchTo: 'sign-up', switchLabel: 'Create an account', autocomplete: 'current-password' },
  'sign-up': { title: 'Create your account', submit: 'Create account', switchTo: 'sign-in', switchLabel: 'I already have an account', autocomplete: 'new-password' },
  recovery: { title: 'Choose a new password', submit: 'Update password', autocomplete: 'new-password' }
};

function setMode(mode) {
  const config = modes[mode];
  const recovering = mode === 'recovery';
  state.passwordRecovery = recovering;
  authForm.dataset.mode = mode;
  $('#auth-title').textContent = config.title;
  $('#auth-submit').textContent = config.submit;
  $('#auth-submit').value = mode;
  $('#auth-switch').textContent = config.switchLabel || '';
  $('#auth-switch').hidden = recovering;
  $('#auth-reset').hidden = mode !== 'sign-in';
  $('#email-field').hidden = recovering;
  authForm.elements.email.required = !recovering;
  authForm.elements.password.autocomplete = config.autocomplete;
  message(recovering ? 'Choose a strong new password for your account.' : '');
}

export function openAuthModal(mode = 'sign-in') {
  authForm.reset();
  setMode(mode);
  openModal(authModal);
}

function updateAccountDisplay() {
  const user = state.currentUser;
  const button = $('#open-auth');
  button.textContent = user ? user.email.slice(0, 2).toUpperCase() : 'Sign in';
  button.setAttribute('aria-label', user ? `Account and settings for ${user.email}` : 'Sign in');
  button.classList.toggle('signed-in', Boolean(user));
  $('#account-email').textContent = user?.email || '';
}

async function updateSession(session) {
  const load = ++state.sessionLoad;
  state.currentUser = session?.user || null;
  const signedIn = Boolean(state.currentUser);
  updateAccountDisplay();
  setSignedInLayout(signedIn);
  // Show the right screen straight away; data fills in when it arrives.
  if (!signedIn) showScreen('welcome');
  else if (!screenOrder.includes(currentScreenName())) showScreen('ledger');
  setLoading(signedIn);
  await loadCategories(load);
  await loadTrips(load);
  await loadTransactions(load);
  if (load !== state.sessionLoad) return;
  setLoading(false);
  renderAll();
}

// Supabase keeps the session in localStorage, so a returning user can see the Ledger
// before the session is confirmed, instead of a blank page.
function hasStoredSession() {
  try { return Object.keys(localStorage).some(key => key.startsWith('sb-') && key.endsWith('-auth-token')); } catch { return false; }
}

async function updatePassword(password) {
  if (!password) { message('Enter a new password to continue.'); return; }
  message('Updating your password…');
  const { error } = await supabaseClient.auth.updateUser({ password });
  if (error) { message(error.message); return; }
  closeModal(authModal);
}

async function sendPasswordReset(email) {
  if (!email) { message('Enter your email first, then choose Forgot password.'); authForm.elements.email.focus(); return; }
  message('Sending password-reset email…');
  const { error } = await supabaseClient.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin });
  message(error ? error.message : 'If an account exists for that email, a reset link is on its way.');
}

async function signInOrUp(mode, email, password) {
  if (!password) { message('Enter your password to continue.'); return; }
  const signingUp = mode === 'sign-up';
  message(signingUp ? 'Creating your account…' : 'Signing you in…');
  const { data, error } = signingUp
    ? await supabaseClient.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } })
    : await supabaseClient.auth.signInWithPassword({ email, password });
  if (error) { message(error.message); return; }
  if (signingUp && !data.session) { message('Check your email to confirm your account, then sign in.'); return; }
  // The SIGNED_IN event loads the new user's data.
  closeModal(authModal);
}

async function submitAuth(event) {
  event.preventDefault();
  const values = new FormData(authForm);
  const action = event.submitter?.value || authForm.dataset.mode;
  const email = values.get('email');
  const password = values.get('password');
  if (state.passwordRecovery) return updatePassword(password);
  if (action === 'reset-password') return sendPasswordReset(email);
  return signInOrUp(action, email, password);
}

function signOut() {
  if (confirm(`Sign out of ${state.currentUser.email}?`)) supabaseClient.auth.signOut();
}

export function initAuth() {
  setupModal(authModal, $('#close-auth'), () => setMode('sign-in'));
  authForm.onsubmit = submitAuth;
  $('#auth-switch').onclick = () => { setMode(modes[authForm.dataset.mode].switchTo); authForm.elements.email.focus(); };
  $('#auth-reset').formNoValidate = true;
  $('#open-auth').onclick = () => (state.currentUser ? showScreen('settings') : openAuthModal());
  $('#welcome-sign-in').onclick = () => openAuthModal('sign-in');
  $('#welcome-sign-up').onclick = () => openAuthModal('sign-up');
  $('#sign-out').onclick = signOut;

  if (hasStoredSession()) {
    setSignedInLayout(true);
    setLoading(true);
    showScreen('ledger');
  } else {
    showScreen('welcome');
  }

  // Supabase fires INITIAL_SESSION on page load, so this listener is the only place data is (re)loaded.
  // Token refreshes and profile updates keep the same user, so they don't trigger a reload.
  supabaseClient.auth.onAuthStateChange((event, session) => {
    if (event === 'PASSWORD_RECOVERY') {
      authForm.reset();
      setMode('recovery');
      openModal(authModal);
    }
    const sameUser = (session?.user?.id || null) === (state.currentUser?.id || null);
    if (event !== 'INITIAL_SESSION' && sameUser) { state.currentUser = session?.user || null; return; }
    // Defer so Supabase calls aren't made inside the auth callback, which can deadlock.
    setTimeout(() => updateSession(session), 0);
  });
}
