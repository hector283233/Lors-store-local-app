// Credentials of the user who logged in through the app.
// Set by authSlice on login() and restoreSession(), cleared on logout().
// There is NO hard-coded fallback: every request goes as the logged-in user.

const toUtf8Binary = (str) =>
    encodeURIComponent(str).replace(/%([0-9A-F]{2})/g, (_, hex) =>
        String.fromCharCode(parseInt(hex, 16))
    );

// Supports non-ASCII logins (e.g. "Şükür")
export const basicAuthHeader = (username, password) =>
    'Basic ' + btoa(toUtf8Binary(`${username}:${password}`));

let current = null;

export const setCredentials = (username, password) => {
    current = { username, password };
};

export const clearCredentials = () => {
    current = null;
};

export const hasCredentials = () => !!current;

// Use in every request: axios.get(url, { headers: getUserAuthHeaders() })
// Throws { code: 'NO_CREDENTIALS' } if nobody is logged in.
export const getUserAuthHeaders = () => {
    if (!current) {
        const e = new Error('Ulgama täzeden giriň');
        e.code = 'NO_CREDENTIALS';
        throw e;
    }
    return { Authorization: basicAuthHeader(current.username, current.password) };
};

// old name, kept so existing imports keep working
export const getAuthHeaders = getUserAuthHeaders;

// Common error text for GET requests; logs out on 401 (password changed / user blocked)
export const authErrorText = (err, dispatch, logoutAction) => {
    if (err?.code === 'NO_CREDENTIALS') return err.message;
    if (err?.response?.status === 401) {
        if (dispatch && logoutAction) dispatch(logoutAction());
        return 'Ulanyjy ady ýa-da parol nädogry';
    }
    if (!err?.response) return 'Serwere birigip bolmady';
    return err.response?.data?.message || err.message || 'Error';
};
