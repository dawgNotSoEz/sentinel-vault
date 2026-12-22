import { isAxiosError } from "axios";
import React, { useState } from "react";
import { Shield, LockKeyhole } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../contexts/useAuth";
import { api } from "../../lib/api";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "../../components/ui/Card";
import { motion } from "framer-motion";

export function LoginPage() {
  const [registering, setRegistering] = useState(false);
  const [fullName, setFullName] = useState("");
  const [created, setCreated] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const { login, isLoading: initializing } = useAuth();
  const navigate = useNavigate();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);
    
    try {
      if (registering) {
        await api.post("/auth/register", { email, password, full_name: fullName.trim() });
        setPassword("");
        setRegistering(false);
        setCreated(true);
        return;
      }
      const res = await api.post("/auth/login", { email, password });
      login(res.data);
      navigate("/");
    } catch (err) {
      const status = isAxiosError(err) ? err.response?.status : undefined;
      setError(status === 401 ? "Incorrect email or password."
        : status === 403 ? "Registration is closed. Contact the vault operator."
        : status === 409 ? "This email is already registered. Try signing in."
        : status === 422 ? "Check your name, email and password."
        : status === 429 ? "Too many attempts. Please try again later."
        : "Unable to connect to the vault. Please try again.");
    } finally {
      setPassword("");
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 p-4 relative overflow-hidden">
      {/* Decorative background glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-cyan-500/10 rounded-full blur-[120px] pointer-events-none" />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <Card className="w-full max-w-md glass">
          <CardHeader className="space-y-3 text-center pt-8">
            <div className="mx-auto bg-slate-900 p-3 rounded-2xl border border-slate-700/50 w-14 h-14 flex items-center justify-center shadow-inner">
              <Shield className="w-8 h-8 text-cyan-400" />
            </div>
            <CardTitle className="text-2xl font-bold tracking-tight text-white">Sentinel Vault</CardTitle>
            <CardDescription className="text-slate-400">{registering ? "Create a vault account" : "Sign in to your vault"}</CardDescription>
          </CardHeader>
          <form onSubmit={handleLogin}>
            <CardContent className="space-y-4">
              {created && !error && <p role="status" className="text-sm text-cyan-300">Account created. Sign in to continue.</p>}
              {registering && (
                <div className="space-y-1">
                  <label htmlFor="name" className="text-sm font-medium text-slate-300">Full name</label>
                  <Input id="name" autoComplete="name" value={fullName} required maxLength={120}
                    onChange={(e) => setFullName(e.target.value)} />
                </div>
              )}
              {error && (
                <div role="alert" className="bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm p-3 rounded-md flex items-center gap-2">
                  <LockKeyhole className="w-4 h-4" />
                  {error}
                </div>
              )}
              <div className="space-y-1">
                <label htmlFor="email" className="text-sm font-medium text-slate-300">Email Address</label>
                <Input
                  id="email" autoComplete="email" maxLength={320} type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.org"
                  required
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="password" className="text-sm font-medium text-slate-300">Password {registering && "(12-128 characters)"}</label>
                <Input
                  id="password" type="password" minLength={registering ? 12 : 1} maxLength={128}
                  autoComplete={registering ? "new-password" : "current-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  required
                />
              </div>
            </CardContent>
            <CardFooter className="pb-8 flex-col gap-4">
              <Button type="submit" className="w-full" size="lg" disabled={initializing || isLoading || (registering && !fullName.trim())}>
                {isLoading ? "Please wait..." : registering ? "Create account" : "Sign in"}
              </Button>
              <button type="button" disabled={isLoading} className="text-sm text-cyan-300 hover:underline"
                onClick={() => {
                  setRegistering(!registering);
                  setPassword("");
                  setCreated(false);
                  setError("");
                }}>
                {registering ? "Back to sign in" : "Create an account"}
              </button>
            </CardFooter>
          </form>
        </Card>
      </motion.div>
    </div>
  );
}
