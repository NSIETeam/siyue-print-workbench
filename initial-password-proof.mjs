// Keep the password from a successful login only in memory and only for the
// same short-lived initial-password flow. The server still verifies it.
export function initialPasswordProof(now = Date.now) {
  let proof;
  return {
    remember(result, password) {
      proof = result?.user?.mustChangePassword && result?.token && typeof password === 'string'
        ? {token: result.token, password, expires: now() + 300000} : undefined;
    },
    current(token) {
      if (!proof || proof.token !== token || now() >= proof.expires) { proof = undefined; return undefined; }
      return proof.password;
    },
    clear() { proof = undefined; }
  };
}
