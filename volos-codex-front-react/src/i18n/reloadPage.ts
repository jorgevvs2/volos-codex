// In its own module so that tests can replace it (jsdom cannot reload).
export const reloadPage = () => window.location.reload();
