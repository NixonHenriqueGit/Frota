import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { PauBrasilTreeMark } from './Sidebar';
import fleetTruckImg from '../assets/images/fleet_delivery_truck_1795777643031.jpg';

import { RegisteredUser } from './UserSettingsModal';

interface LoginScreenProps {
  users: RegisteredUser[];
  onLogin: (user: RegisteredUser) => void;
}

const FALLBACK_MASTER_USER: RegisteredUser = {
  matricula: 'G1009',
  senha: 'Frota01',
  name: 'Gestor Frota',
  role: 'usuario',
  isSystemDefault: true,
};

export const LoginScreen: React.FC<LoginScreenProps> = ({ users, onLogin }) => {
  const [matricula, setMatricula] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [bgImgError, setBgImgError] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const normalizedMatricula = matricula.trim().toUpperCase();
    if (!normalizedMatricula || !password) {
      setNotice(null);
      setErrorMsg('Por favor, preencha a matrícula e a senha para acessar.');
      return;
    }
    const matchedUser =
      users.find(
        (u) =>
          u.matricula.trim().toUpperCase() === normalizedMatricula &&
          u.senha === password
      ) ??
      (normalizedMatricula === FALLBACK_MASTER_USER.matricula &&
      password === FALLBACK_MASTER_USER.senha
        ? FALLBACK_MASTER_USER
        : undefined);

    if (!matchedUser) {
      setNotice(null);
      setErrorMsg('Matrícula ou senha inválidas. Verifique seus dados e tente novamente.');
      return;
    }
    setErrorMsg(null);
    setNotice(null);
    onLogin(matchedUser);
  };

  const handleSupport = () => {
    setErrorMsg(null);
    setNotice('Atendimento ao suporte Pau Brasil disponível pelo canal interno da equipe.');
  };

  const handleForgot = () => {
    setErrorMsg(null);
    setNotice(
      matricula.trim()
        ? `Solicitação de recuperação registrada para a matrícula ${matricula.trim().toUpperCase()}.`
        : 'Informe sua matrícula acima ou procure a gestão de frota para redefinir a senha.'
    );
  };

  return (
    <div className="min-h-[100dvh] w-full bg-gradient-to-br from-[#D9E3F0] via-[#CEDAE9] to-[#C2D1E5] flex items-center justify-center p-4 sm:p-8">
      <div className="mx-auto my-auto w-full max-w-[1080px] rounded-3xl bg-white border-2 border-[#B6C6DC] shadow-[0_26px_68px_rgba(6,41,90,0.22),0_6px_18px_rgba(15,23,42,0.09)] p-5 sm:p-6 lg:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
        {/* Left Form Section */}
        <div className="lg:col-span-5 px-2 sm:px-4 py-3 sm:py-4 flex flex-col items-center justify-center">
          <div className="w-full max-w-[360px] mx-auto">
            {/* Platform Brand Header */}
            <div className="flex items-center gap-3 mb-6">
              <div className="w-11 h-11 rounded-xl bg-[#001A6E] flex items-center justify-center shadow-sm shrink-0">
                <PauBrasilTreeMark className="w-6 h-6" />
              </div>
              <div className="leading-tight">
                <div className="text-base tracking-[0.14em] text-[#001A6E]">
                  <span className="font-light">PAU</span>
                  <span className="font-extrabold">BRASIL</span>
                </div>
                <p className="text-[11px] font-semibold text-slate-500 tracking-wide">
                  distribuidora ambev
                </p>
              </div>
            </div>

            <div className="space-y-1 mb-6">
              <h1 className="font-display text-2xl sm:text-[1.65rem] font-bold text-slate-900 tracking-tight">
                Entrar
              </h1>
              <p className="text-sm text-slate-600">
                Insira seus Dados para acessar a Plataforma.
              </p>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="mb-4 px-3.5 py-2.5 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-700"
              >
                {errorMsg}
              </div>
            )}

            {notice && (
              <div className="mb-4 px-3.5 py-2.5 rounded-lg bg-blue-50 border border-blue-200 text-xs font-medium text-[#001A6E]">
                {notice}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="relative pt-1">
                <label
                  htmlFor="login-matricula"
                  className="absolute -top-1 left-3 px-1 bg-white text-[11px] font-medium text-slate-500 z-10"
                >
                  Matrícula*
                </label>
                <input
                  id="login-matricula"
                  type="text"
                  autoComplete="username"
                  value={matricula}
                  onChange={(e) => {
                    setMatricula(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                    if (notice) setNotice(null);
                  }}
                  placeholder="Digite sua Matrícula"
                  className="w-full h-11 px-4 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#001A6E] focus:ring-2 focus:ring-[#001A6E]/10 focus:outline-none transition-all"
                />
              </div>

              <div className="relative pt-1">
                <label
                  htmlFor="login-password"
                  className="absolute -top-1 left-3 px-1 bg-white text-[11px] font-medium text-slate-500 z-10"
                >
                  Senha*
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (errorMsg) setErrorMsg(null);
                      if (notice) setNotice(null);
                    }}
                    placeholder="Digite a sua Senha"
                    className="w-full h-11 pl-4 pr-11 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#001A6E] focus:ring-2 focus:ring-[#001A6E]/10 focus:outline-none transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-700 hover:text-[#001A6E] cursor-pointer"
                  >
                    {showPassword ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="w-full h-11 rounded-xl bg-[#001A6E] hover:bg-[#0B3C7D] text-white text-sm font-semibold shadow-md shadow-[#001A6E]/20 transition-all cursor-pointer"
              >
                Acessar Conta
              </button>
            </form>

            <div className="my-4 border-t border-slate-200" />

            <div className="space-y-3 text-center">
              <button
                type="button"
                onClick={handleForgot}
                className="w-full h-10 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs sm:text-sm font-medium transition-colors cursor-pointer"
              >
                Esqueci a Senha
              </button>
              <div>
                <button
                  type="button"
                  onClick={handleSupport}
                  className="text-xs sm:text-sm font-semibold text-slate-800 hover:text-[#001A6E] hover:underline cursor-pointer"
                >
                  Conversar com o Suporte
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right Visual Brand Panel with Fleet Truck Photo */}
        <div className="lg:col-span-7 relative min-h-[340px] sm:min-h-[440px] lg:min-h-[500px] rounded-2xl overflow-hidden bg-[#001A6E] p-6 sm:p-8 flex flex-col justify-between text-white">
          {!bgImgError && (
            <img
              src={fleetTruckImg}
              alt="Caminhão da frota Pau Brasil Distribuidora Ambev em operação logística"
              referrerPolicy="no-referrer"
              onError={() => setBgImgError(true)}
              className="absolute inset-0 w-full h-full object-cover object-[72%_center] pointer-events-none select-none"
            />
          )}

          {/* Measured directional contrast scrims keeping truck sharp on the right and text crisp on the left */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#001A6E]/92 via-[#001A6E]/68 to-[#001A6E]/20 pointer-events-none"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#00124D]/85 via-transparent to-[#001A6E]/55 pointer-events-none"
          />

          {/* Top header bar */}
          <div className="relative z-10 flex items-center justify-between text-[11px] text-blue-100/90">
            <span className="font-semibold tracking-wider uppercase">
              Portal Operacional de Frota
            </span>
            <span className="font-mono tabular-nums">Brejo · PB</span>
          </div>

          {/* Center-left brand & fleet message */}
          <div className="relative z-10 my-6 flex flex-col items-start gap-5 max-w-md">
            <div className="flex flex-col items-start">
              <PauBrasilTreeMark className="w-12 h-12 mb-2 drop-shadow-md" />
              <div className="text-xl tracking-[0.16em] text-white leading-none drop-shadow-sm">
                <span className="font-light">PAU</span>
                <span className="font-extrabold">BRASIL</span>
              </div>
              <span className="text-xs sm:text-sm font-semibold text-blue-100 mt-1 tracking-wide">
                distribuidora ambev
              </span>
            </div>

            <div className="space-y-2.5">
              <div className="w-16 h-1 rounded-full bg-emerald-400" />
              <h2 className="font-display text-2xl sm:text-[1.75rem] font-extrabold tracking-tight leading-[1.15] [text-wrap:balance] drop-shadow-sm">
                Disponibilidade de Frota Pau Brasil Brejo
              </h2>
            </div>
          </div>

          <div className="relative z-10 pt-3.5 border-t border-white/20 flex items-center justify-between text-[11px] text-blue-100/85">
            <span>Pau Brasil Distribuidora Ambev</span>
            <span>Padrão DPO · Gestão de Frota</span>
          </div>
        </div>
      </div>
    </div>
  );
};
