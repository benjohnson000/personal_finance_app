// Sign-in, sign-up, password reset and reacting to session changes.
import { $ } from './utils.js';
import { state } from './state.js';
import { supabaseClient } from './supabase.js';
import { loadCategories, loadTransactions, loadTrips } from './data.js';
import { closeModal, openModal, setupModal } from './modal.js';
import { setNavigationVisible, showScreen } from './navigation.js';
import { renderAll } from './render.js';

const authModal = $('#auth-modal');
const authForm = $('#auth-form');
const message = text => { $('#auth-message').textContent = text; };

function setRecoveryMode(recovering) {
  state.passwordRecovery = recovering;
  $('#auth-title').textContent = recovering ? 'Choose a new password' : 'Sign in';
  $('#email-field').hidden = recovering;
  authForm.elements.email.required = !recovering;
  authForm.querySelector('.auth-secondary').hidden = recovering;
  authForm.querySelector('.auth-link').hidden = recovering;
  authForm.querySelector('.save').textContent = recovering ? 'Update password' : 'Sign in';
  message(recovering ? 'Choose a strong new password for your account.' : '');
}

function resetAuthForm() {
  authForm.reset();
  setRecoveryMode(false);
}

export function openAuthModal() {
  resetAuthForm();
  openModal(authModal);
}

function updateAccountButton() {
  const user = state.currentUser;
  const button = $('#open-auth');
  button.textContent = user ? user.email.slice(0, 2).toUpperCase() : 'Sign in';
  button.setAttribute('aria-label', user ? `Sign out of ${user.email}` : 'Sign in');
  button.title = user ? `Signed in as ${user.email}. Click to sign out.` : '';
  button.classList.toggle('signed-in', Boolean(user));
}

async function updateSession(session) {
  const load = ++state.sessionLoad;
  state.currentUser = session?.user || null;
  updateAccountButton();
  setNavigationVisible(Boolean(state.currentUser));
  if (!state.currentUser) showScreen('ledger');
  await loadCategories(load);
  await loadTrips(load);
  await loadTransactions(load);
  if (load === state.sessionLoad) renderAll();
}

async function updatePassword(password) {
  if (!password) { message('Enter a new password to continue.'); return; }
  message('Updating your password…');
  const { error } = await supabaseClient.auth.updateUser({ password });
  if (error) { message(error.message); return; }
  resetAuthForm();
  closeModal(authModal);
}

async function sendPasswordReset(email) {
  message('Sending password-reset email…');
  const { error } = await supabaseClient.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin });
  message(error ? error.message : 'If an account exists for that email, a reset link is on its way.');
}

async function signInOrUp(action, email, password) {
  if (!password) { message('Enter your password to continue.'); return; }
  const signingUp = action === 'sign-up';
  message(signingUp ? 'Creating your account…' : 'Signing you in…');
  const { data, error } = signingUp
    ? await supabaseClient.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } })
    : await supabaseClient.auth.signInWithPassword({ email, password });
  if (error) { message(error.message); return; }
  if (signingUp && !data.session) { message('Check your email to confirm your account, then sign in.'); return; }
  // The SIGNED_IN event loads the new user's data.
  authForm.reset();
  closeModal(authModal);
}

async function submitAuth(event) {
  event.preventDefault();
  const values = new FormData(authForm);
  const action = event.submitter?.value || 'sign-in';
  const email = values.get('email');
  const password = values.get('password');
  if (state.passwordRecovery) return updatePassword(password);
  if (action === 'reset-password') return sendPasswordReset(email);
  return signInOrUp(action, email, password);
}

export function initAuth() {
  setupModal(authModal, $('#close-auth'), resetAuthForm);
  authForm.onsubmit = submitAuth;
  $('#open-auth').onclick = () => {
    if (!state.currentUser) { openAuthModal(); return; }
    if (confirm(`Sign out of ${state.currentUser.email}?`)) supabaseClient.auth.signOut();
  };

  // Supabase fires INITIAL_SESSION on page load, so this listener is the only place data is (re)loaded.
  // Token refreshes and profile updates keep the same user, so they don't trigger a reload.
  supabaseClient.auth.onAuthStateChange((event, session) => {
    if (event === 'PASSWORD_RECOVERY') {
      setRecoveryMode(true);
      openModal(authModal);
    }
    const sameUser = (session?.user?.id || null) === (state.currentUser?.id || null);
    if (event !== 'INITIAL_SESSION' && sameUser) { state.currentUser = session?.user || null; return; }
    // Defer so Supabase calls aren't made inside the auth callback, which can deadlock.
    setTimeout(() => updateSession(session), 0);
  });
}
