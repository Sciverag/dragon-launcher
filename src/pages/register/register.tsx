import { useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { authService } from "../../services/authService";
import { navigateWithTransition } from "../../utils/animations";
import "./register.css";

const LOGIN_SELECTORS = [
  ".login-ocean-top",
  ".login-ocean-bottom",
  ".login-register-button",
  ".return-button",
  ".login-card",
];
const ANIMATION_DURATION = 1000;

export default function Register() {
  const navigate = useNavigate();
  const [avatar, setAvatar] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target as HTMLInputElement;
    const files = input.files;
    if (!files || files.length === 0) return;
    const file = files[0];
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      setAvatar(result);
      input.value = "";
    };
    reader.readAsDataURL(file);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (loading) return;
  };

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    if (loading) return;
    (e.currentTarget as HTMLElement).classList.add("drag-over");
  };

  const handleDragLeave = (e: React.DragEvent) => {
    if (loading) return;
    (e.currentTarget as HTMLElement).classList.remove("drag-over");
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (loading) return;
    (e.currentTarget as HTMLElement).classList.remove("drag-over");
    const files = e.dataTransfer.files;
    if (!files || files.length === 0) return;
    const file = files[0];
    if (!file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      setAvatar(result);
      if (fileInputRef.current) fileInputRef.current.value = "";
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      await authService.register({ avatar, username, email, password });
      navigate("/library");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error durante el registro",
      );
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
        onClick={() => handleNavigation("/login")}
      >
        <span className="material-symbols-outlined">person</span> Iniciar sesión
      </button>
      <div className="login-card">
        <h1 className="login-title">Registrarse</h1>

        <form onSubmit={handleSubmit} className="login-form">
          {error && <div className="error-message">{error}</div>}

          <div
            className="form-group-image glass"
            onClick={() => !loading && fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ")
                fileInputRef.current?.click();
            }}
            onDragOver={handleDragOver}
            onDragEnter={handleDragEnter}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            {avatar ? (
              <img src={avatar} alt="Avatar" className="avatar-preview" />
            ) : (
              <div className="avatar_label" aria-hidden>
                <span className="material-symbols-outlined">person</span>
              </div>
            )}
            <div className="edit_label" aria-hidden>
              <span className="material-symbols-outlined">edit</span>
            </div>
            <input
              id="avatar"
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleAvatarChange}
              disabled={loading}
              style={{ display: "none" }}
            />
          </div>

          <div className="form-group">
            <label htmlFor="username">
              {" "}
              <span className="material-symbols-outlined">person</span>
            </label>
            <input
              id="username"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Nombre de usuario"
              disabled={loading}
              required
            />
          </div>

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
            {loading ? "Registrando..." : "Registrarse"}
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
