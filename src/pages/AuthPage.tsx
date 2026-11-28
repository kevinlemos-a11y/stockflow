import { FormEvent, useState } from 'react';
import { Boxes, CheckCircle2, Lock, Mail } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';

type AuthMode = 'login' | 'register' | 'forgot' | 'reset';

export function AuthPage() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<AuthMode>('login');

  // Login fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Register fields
  const [companyName, setCompanyName] = useState('');
  const [cnpj, setCnpj] = useState('');
  const [segment, setSegment] = useState('Comércio em Geral');
  const [phone, setPhone] = useState('');
  const [userName, setUserName] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [seedSampleData, setSeedSampleData] = useState(false);

  // Recovery fields
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setError(null);
    setInfoMessage(null);
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError('Preencha e-mail e senha para entrar.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await login(email.trim(), password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível entrar.');
      setLoading(false);
    }
  };

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    if (!companyName.trim() || !userName.trim() || !email.trim() || !password) {
      setError('Preencha todos os campos obrigatórios da empresa e do responsável.');
      return;
    }
    if (password.length < 8) {
      setError('A senha deve ter no mínimo 8 caracteres.');
      return;
    }
    if (password !== confirmPassword) {
      setError('A confirmação de senha não confere.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      await register({
        companyName: companyName.trim(),
        cnpj: cnpj.trim(),
        segment: segment.trim(),
        phone: phone.trim(),
        userName: userName.trim(),
        email: email.trim(),
        password,
        seedSampleData,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao criar conta da empresa.');
      setLoading(false);
    }
  };

  const handleForgot = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      setError('Informe o e-mail cadastrado.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await api.auth.forgotPassword(email.trim());
      setInfoMessage(res.message);
      setMode('reset');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao solicitar recuperação.');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !resetCode.trim() || newPassword.length < 8) {
      setError('Informe e-mail, código de recuperação e nova senha com no mínimo 8 caracteres.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await api.auth.resetPassword({
        email: email.trim(),
        code: resetCode.trim(),
        newPassword,
      });
      setPassword('');
      setResetCode('');
      setNewPassword('');
      setMode('login');
      setInfoMessage(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao redefinir a senha.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      {/* Left Brand Panel */}
      <div className="lg:w-[44%] bg-[#0B1E3B] text-white p-8 sm:p-12 flex flex-col justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-blue-600 flex items-center justify-center">
            <Boxes className="w-5 h-5 text-white" aria-hidden="true" />
          </div>
          <span className="text-xl font-bold tracking-tight">StockFlow</span>
        </div>

        <div className="my-10 lg:my-0 max-w-md space-y-6">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-balance leading-tight">
            Gestão de estoque empresarial com rastreabilidade e dados isolados por empresa.
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            Controle entradas, saídas, ajustes de inventário, reposição de estoque mínimo,
            fornecedores e relatórios exportáveis em um único painel.
          </p>

          <ul className="space-y-3 pt-2 text-sm text-slate-200">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" aria-hidden="true" />
              <span>Ambiente isolado para cada empresa com controle de acesso autenticado.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" aria-hidden="true" />
              <span>Movimentações atômicas com histórico completo de usuário, motivo e saldo.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" aria-hidden="true" />
              <span>Exportação de listas de reposição, relatórios em CSV/Excel e backup JSON.</span>
            </li>
          </ul>
        </div>

        <p className="text-xs text-slate-400">
          StockFlow · Plataforma de Controle de Estoque para PMEs
        </p>
      </div>

      {/* Right Auth Form Panel */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          {/* Top mode switcher for login/register */}
          {(mode === 'login' || mode === 'register') && (
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg mb-6">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className={`py-2 text-xs font-semibold rounded-md transition-colors ${
                  mode === 'login'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Entrar na conta
              </button>
              <button
                type="button"
                onClick={() => switchMode('register')}
                className={`py-2 text-xs font-semibold rounded-md transition-colors ${
                  mode === 'register'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Cadastrar empresa
              </button>
            </div>
          )}

          {error && (
            <div className="mb-4 px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          {infoMessage && (
            <div className="mb-4 px-4 py-3 rounded-lg bg-blue-50 border border-blue-200 text-xs font-medium text-blue-800">
              {infoMessage}
            </div>
          )}

          {mode === 'login' && (
            <form onSubmit={handleLogin} noValidate className="space-y-4">
              <div>
                <h2 className="text-xl font-bold text-slate-900">Acessar StockFlow</h2>
                <p className="text-xs text-slate-500 mt-1">
                  Entre com o e-mail e senha do usuário responsável pela empresa.
                </p>
              </div>

              <div>
                <label htmlFor="login-email" className="block text-sm font-medium text-slate-700 mb-1.5">
                  E-mail
                </label>
                <div className="relative">
                  <Mail
                    className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="contato@suaempresa.com.br"
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="login-password" className="block text-sm font-medium text-slate-700">
                    Senha
                  </label>
                  <button
                    type="button"
                    onClick={() => switchMode('forgot')}
                    className="text-xs font-medium text-blue-600 hover:text-blue-700"
                  >
                    Esqueci minha senha
                  </button>
                </div>
                <div className="relative">
                  <Lock
                    className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="login-password"
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Sua senha"
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-60 transition-colors"
              >
                {loading ? 'Entrando...' : 'Entrar no Sistema'}
              </button>

              <div className="pt-4 mt-2 border-t border-slate-100 space-y-2.5">
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-1">
                  <p className="font-semibold text-slate-800">Acesso de teste pronto para uso:</p>
                  <p className="font-mono">
                    E-mail: <strong className="text-slate-900">demo@stockflow.com.br</strong>
                  </p>
                  <p className="font-mono">
                    Senha: <strong className="text-slate-900">StockFlow@2026</strong>
                  </p>
                </div>
                <button
                  type="button"
                  disabled={loading}
                  onClick={async () => {
                    setEmail('demo@stockflow.com.br');
                    setPassword('StockFlow@2026');
                    setLoading(true);
                    setError(null);
                    try {
                      await login('demo@stockflow.com.br', 'StockFlow@2026');
                    } catch (err) {
                      setError(
                        err instanceof Error ? err.message : 'Erro ao entrar com conta de teste.'
                      );
                      setLoading(false);
                    }
                  }}
                  className="w-full py-2 px-4 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 disabled:opacity-60 transition-colors"
                >
                  Entrar com conta de teste
                </button>
              </div>
            </form>
          )}

          {mode === 'register' && (
            <form onSubmit={handleRegister} noValidate className="space-y-3.5">
              <div>
                <h2 className="text-xl font-bold text-slate-900">Cadastrar Nova Empresa</h2>
                <p className="text-xs text-slate-500 mt-1">
                  Crie um ambiente exclusivo e isolado para a sua operação.
                </p>
              </div>

              <div>
                <label htmlFor="reg-company" className="block text-xs font-medium text-slate-700 mb-1">
                  Nome da empresa <span className="text-red-600">*</span>
                </label>
                <input
                  id="reg-company"
                  type="text"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Ex.: Mercado Central Ltda"
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="reg-cnpj" className="block text-xs font-medium text-slate-700 mb-1">
                    CNPJ (opcional)
                  </label>
                  <input
                    id="reg-cnpj"
                    type="text"
                    value={cnpj}
                    onChange={(e) => setCnpj(e.target.value)}
                    placeholder="00.000.000/0001-00"
                    className="w-full px-3.5 py-2 text-sm font-mono rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div>
                  <label htmlFor="reg-segment" className="block text-xs font-medium text-slate-700 mb-1">
                    Segmento
                  </label>
                  <select
                    id="reg-segment"
                    value={segment}
                    onChange={(e) => setSegment(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    <option value="Comércio em Geral">Comércio em Geral</option>
                    <option value="Mercearia e Alimentos">Mercearia e Alimentos</option>
                    <option value="Papelaria e Escritório">Papelaria e Escritório</option>
                    <option value="Eletrônicos e Acessórios">Eletrônicos e Acessórios</option>
                    <option value="Moda e Vestuário">Moda e Vestuário</option>
                    <option value="Materiais e Ferragens">Materiais e Ferragens</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="reg-user" className="block text-xs font-medium text-slate-700 mb-1">
                    Responsável <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="reg-user"
                    type="text"
                    value={userName}
                    onChange={(e) => setUserName(e.target.value)}
                    placeholder="Seu nome completo"
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div>
                  <label htmlFor="reg-phone" className="block text-xs font-medium text-slate-700 mb-1">
                    Telefone (opcional)
                  </label>
                  <input
                    id="reg-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="(11) 99999-0000"
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="reg-email" className="block text-xs font-medium text-slate-700 mb-1">
                  E-mail de acesso <span className="text-red-600">*</span>
                </label>
                <input
                  id="reg-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="responsavel@empresa.com.br"
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="reg-pass" className="block text-xs font-medium text-slate-700 mb-1">
                    Senha (mín. 8) <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="reg-pass"
                    type="password"
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Mínimo 8 caracteres"
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div>
                  <label htmlFor="reg-pass2" className="block text-xs font-medium text-slate-700 mb-1">
                    Confirmar senha <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="reg-pass2"
                    type="password"
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repita a senha"
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>

              <label className="flex items-start gap-2.5 pt-1 text-xs text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={seedSampleData}
                  onChange={(e) => setSeedSampleData(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                />
                <span>
                  Incluir catálogo inicial de exemplo (6 produtos e 1 fornecedor) para testar o
                  sistema imediatamente.
                </span>
              </label>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-60 transition-colors"
              >
                {loading ? 'Criando empresa...' : 'Criar Conta Empresarial'}
              </button>
            </form>
          )}

          {mode === 'forgot' && (
            <form onSubmit={handleForgot} noValidate className="space-y-4">
              <div>
                <h2 className="text-xl font-bold text-slate-900">Recuperar Senha</h2>
                <p className="text-xs text-slate-500 mt-1">
                  Informe seu e-mail cadastrado para gerar um código de redefinição válido por 15
                  minutos.
                </p>
              </div>

              <div>
                <label htmlFor="forgot-email" className="block text-sm font-medium text-slate-700 mb-1.5">
                  E-mail cadastrado
                </label>
                <input
                  id="forgot-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="contato@suaempresa.com.br"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-60 transition-colors"
              >
                {loading ? 'Solicitando...' : 'Solicitar Código de Recuperação'}
              </button>

              <div className="flex items-center justify-between text-xs pt-2">
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="text-slate-600 hover:text-slate-900 font-medium"
                >
                  Voltar ao login
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('reset')}
                  className="text-blue-600 hover:text-blue-700 font-medium"
                >
                  Já tenho um código
                </button>
              </div>
            </form>
          )}

          {mode === 'reset' && (
            <form onSubmit={handleReset} noValidate className="space-y-4">
              <div>
                <h2 className="text-xl font-bold text-slate-900">Redefinir Senha</h2>
                <p className="text-xs text-slate-500 mt-1">
                  Informe o código de recuperação gerado pelo servidor e defina sua nova senha.
                </p>
              </div>

              <div>
                <label htmlFor="reset-email" className="block text-xs font-medium text-slate-700 mb-1">
                  E-mail
                </label>
                <input
                  id="reset-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div>
                <label htmlFor="reset-code" className="block text-xs font-medium text-slate-700 mb-1">
                  Código de recuperação
                </label>
                <input
                  id="reset-code"
                  type="text"
                  value={resetCode}
                  onChange={(e) => setResetCode(e.target.value.toUpperCase())}
                  placeholder="Ex.: A1B2C3D4"
                  className="w-full px-3.5 py-2 text-sm font-mono uppercase rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div>
                <label htmlFor="reset-pass" className="block text-xs font-medium text-slate-700 mb-1">
                  Nova senha (mín. 8 caracteres)
                </label>
                <input
                  id="reset-pass"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-60 transition-colors"
              >
                {loading ? 'Redefinindo...' : 'Salvar Nova Senha'}
              </button>

              <button
                type="button"
                onClick={() => switchMode('login')}
                className="w-full text-center text-xs text-slate-600 hover:text-slate-900 font-medium pt-1"
              >
                Voltar ao login
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
