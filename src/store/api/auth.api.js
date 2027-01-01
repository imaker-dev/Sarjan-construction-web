import Api from "../api-client";

export default false
  ? {
      message: "You are Offline. Please turn on the internet",
    }
  : {
      logInApi: (values) => {
        const payload = { ...(values || {}) };
        delete payload.remember;
        return Api.post("/auth/login", payload);
      },
      verifyMfaApi: (values) => {
        const payload = { ...(values || {}) };
        delete payload.remember;
        return Api.post("/auth/mfa/verify", payload);
      },
      logoutApi: () => {
        return Api.post("/auth/logout", {});
      },
      meApi: () => {
        return Api.get("/auth/me");
      },
      verifyCompanyClaimTokenApi: (token) => {
        return Api.get(`/auth/claim/verify?token=${encodeURIComponent(token)}`);
      },
      completeOnboardingApi: (values) => {
        return Api.post("/auth/claim/onboard", values);
      },
    };
