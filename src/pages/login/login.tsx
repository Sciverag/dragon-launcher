import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { authService } from "../../services/authService";
import { navigateWithTransition } from "../../utils/animations";
import "./login.css";

const LOGIN_SELECTORS = [
  ".login-ocean-top",
  ".login-ocean-bottom",
  ".login-register-button",
  ".return-button",
  ".login-card",
];
const ANIMATION_DURATION = 1000;

export default function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      await authService.login({ email, password });
      navigate("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error durante el login");
    } finally {
      setLoading(false);
    }
  };

  const handleNavigation = (route: string) => {
    navigateWithTransition(LOGIN_SELECTORS, () => {
      navigate(route);
    }, ANIMATION_DURATION);
  };

  return (
    <div className="login-container">
      <div className="ocean login-ocean-top">
        <div className="wave"></div>
        <div className="wave"></div>
      </div>
      <button
        className="button login-register-button"
        onClick={() => handleNavigation("/register")}
      >
        <span className="material-symbols-outlined">person_add</span>{" "}
        Registrarse
      </button>
      <div className="login-card">
        <h1 className="login-title">Iniciar Sesión</h1>

        <form onSubmit={handleSubmit} className="login-form">
          {error && <div className="error-message">{error}</div>}

          <div className="form-group">
            <label htmlFor="email">
              {" "}
              <span className="material-symbols-outlined">mail</span>
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email"
              disabled={loading}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="password">
              {" "}
              <span className="material-symbols-outlined">password</span>
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Contraseña"
              disabled={loading}
              required
            />
          </div>

          <button type="submit" className="button" disabled={loading}>
            {loading ? "Iniciando sesión..." : "Iniciar Sesión"}
          </button>
        </form>
      </div>
      <button
        className="button return-button"
        onClick={() => handleNavigation("/library")}
      >
        <span className="material-symbols-outlined">arrow_back</span>
      </button>
      <div className="ocean login-ocean-bottom">
        <div className="wave"></div>
        <div className="wave"></div>
      </div>
    </div>
  );
}
