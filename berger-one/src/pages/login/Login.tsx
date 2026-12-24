import { useEffect, useState } from 'react';
import { GetProdDevImgRouteBuilder } from '../../services/functions/getProdDevUrlBuilder'
import { IoMdPerson } from "react-icons/io";
import { RiLockPasswordFill } from "react-icons/ri";
import { FaCheck } from "react-icons/fa6";
import { IoEye, IoEyeOff } from "react-icons/io5";
// import { ValidateLogin } from '../../services/api/login/loginSevice';
import { commonErrorToast, commonSuccessToast } from '../../services/functions/commonToast';
import { useNavigate } from 'react-router-dom';
import Cookies from 'js-cookie';
import { UseAuthStore } from '../../services/store/AuthStore';
import { ValidateLogin } from '../../services/login/loginSevice';
import ForgotPasswordModal from './ForgotPasswordModal';
import ForceChangePasswordModal from './ForceChangePasswordModal';
import LoginCaptcha from './LoginCaptcha';
import { loginFieldIconClass, loginInputClass, loginInputShellClass, loginLabelClass } from './loginFormStyles';
// import { UseAuthStore } from '../../services/store/AuthStore';

const Login = () => {
    const { login }: any = UseAuthStore();
    // const user = UseAuthStore((state: any) => state.userDetails);

    const [loginData, setLoginData] = useState({ email: '', password: '' });
    const [loading, setLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [showForgotPassword, setShowForgotPassword] = useState(false);
    const [showForceChangePassword, setShowForceChangePassword] = useState(false);
    const [forceChangeUser, setForceChangeUser] = useState({ userId: '', mobileNo: '' });
    const [captchaVerified, setCaptchaVerified] = useState(false);
    const [captchaLocked, setCaptchaLocked] = useState(false);
    const [captchaResetKey, setCaptchaResetKey] = useState(0);

    const navigate = useNavigate();

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (captchaLocked) {
            commonErrorToast('CAPTCHA is temporarily locked. Please wait and try again.');
            return;
        }
        if (!captchaVerified) {
            commonErrorToast('Please verify the CAPTCHA before signing in');
            return;
        }
        setLoading(true);
        let postObj: { user_id: any; password: any } = { user_id: loginData.email, password: loginData.password };
        try {
            const response: any = await ValidateLogin(postObj);
            if (response && response.success && response.message && response.token) {
                if (response.data?.pwd_reset_required_yn === 'Y') {
                    setForceChangeUser({
                        userId: response.data?.user_id || loginData.email,
                        mobileNo: response.data?.mobile || '',
                    });
                    setShowForceChangePassword(true);
                    return;
                }
                const user = { userDetails: response };
                localStorage.setItem('_token', response.token);
                localStorage.setItem('_refresh_token', response.refresh_token);
                commonSuccessToast('Login Successful');
                login(user);
                Cookies.set('authToken', response.token);
                // setTimeout(() => navigate('/'));
                setTimeout(() => {
                    window.location.href = "/BERGERONE/";
                }, 100);
            } else {
                commonErrorToast(response.message);
                setCaptchaVerified(false);
                setCaptchaResetKey((key) => key + 1);
            }
        } catch (error) {
            commonErrorToast('Login Failed - ' + error);
            setCaptchaVerified(false);
            setCaptchaResetKey((key) => key + 1);
        } finally {
            setLoading(false); // Stop loading after the operation is complete
        }
    };

    useEffect(() => {
        const reloaded = sessionStorage.getItem("login_reloaded");
      
        if (!reloaded) {
          sessionStorage.setItem("login_reloaded", "true");
          window.location.reload();
        }
      }, []);


    return (
        <div className="h-dvh overflow-hidden">
            <div className="bgImgFixed absolute inset-0">
                <img src={GetProdDevImgRouteBuilder('/assets/images/auth/bg-gradient.png')} alt="image" className="h-full w-full object-cover" />
            </div>
            <div
                className={`bgImgFixed relative box-border flex h-dvh max-h-dvh items-center justify-center overflow-hidden bg-[url(${GetProdDevImgRouteBuilder(
                    '/assets/images/auth/map.png'
                )})] bg-cover bg-center bg-no-repeat px-6 py-4 dark:bg-[#060818] sm:px-16`}
            >
                <img src={GetProdDevImgRouteBuilder('/assets/images/auth/coming-soon-object1.png')} alt="image" className="absolute left-0 top-1/2 h-full max-h-[893px] -translate-y-1/2" />
                <img src={GetProdDevImgRouteBuilder('/assets/images/auth/coming-soon-object2.png')} alt="image" className="absolute left-24 top-0 h-40 md:left-[30%]" />
                <img src={GetProdDevImgRouteBuilder('/assets/images/auth/coming-soon-object3.png')} alt="image" className="absolute right-0 top-0 h-[300px]" />
                <img src={GetProdDevImgRouteBuilder('/assets/images/auth/polygon-object.svg')} alt="image" className="absolute bottom-0 end-[28%]" />

                <div className="relative flex max-h-[calc(100dvh-2rem)] min-h-0 w-full max-w-[1502px] flex-col overflow-hidden rounded-2xl bg-white/50 shadow-2xl shadow-indigo-900/10 ring-1 ring-white/70 backdrop-blur-xl dark:bg-black/50 dark:ring-white/10 lg:flex-row lg:gap-10 xl:gap-0">
                    <div className="relative hidden w-full items-center justify-center bg-[linear-gradient(225deg,rgba(239,18,98,1)_0%,rgba(67,97,238,1)_100%)] p-5 lg:inline-flex lg:max-w-[835px] xl:-ms-28 ltr:xl:skew-x-[14deg] rtl:xl:skew-x-[-14deg]">
                        <div className="absolute inset-y-0 w-8 from-primary/10 via-transparent to-transparent ltr:-right-10 ltr:bg-gradient-to-r rtl:-left-10 rtl:bg-gradient-to-l xl:w-16 ltr:xl:-right-20 rtl:xl:-left-20"></div>
                        <div className="ltr:xl:-skew-x-[14deg] rtl:xl:skew-x-[14deg]">
                            <img src={GetProdDevImgRouteBuilder('/assets/images/bergerLogo.png')} alt="Logo" className="mx-auto mt-10 max-h-16 w-auto" />
                            <div className="hidden w-full max-w-[380px] lg:block">
                                <img src={GetProdDevImgRouteBuilder('/assets/images/auth/login.svg')} alt="Cover Image" className="max-h-[min(38vh,320px)] w-full object-contain" />
                            </div>
                        </div>
                    </div>
                    <div className="relative flex min-h-0 w-full min-w-0 flex-col bg-gradient-to-br from-white/90 via-slate-50/95 to-indigo-50/40 lg:max-w-[667px] dark:from-slate-900/95 dark:via-slate-900/90 dark:to-indigo-950/30">
                        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(239,18,98,0.06),transparent_55%),radial-gradient(ellipse_at_bottom_left,rgba(67,97,238,0.08),transparent_50%)]" />
                        <div className="relative flex min-h-0 flex-1 flex-col justify-center overflow-hidden px-4 py-3 sm:px-6 sm:py-4">
                            <div className="mx-auto w-full max-w-[420px]">
                            <div className="mb-3">
                                <h1 className="text-2xl font-extrabold uppercase !leading-snug text-primary md:text-3xl dark:text-white">Sign in</h1>
                                <p className="text-sm font-bold leading-snug text-white-dark dark:text-slate-500">
                                    Enter your User ID and Password to Login
                                </p>
                            </div>
                            <form className="space-y-2.5 dark:text-white">
                                <div>
                                    <label htmlFor="email" className={loginLabelClass}>
                                        User ID
                                    </label>
                                    <div className={loginInputShellClass}>
                                        <div className="relative ps-[3.25rem] pe-3">
                                            <span className={loginFieldIconClass}>
                                                <IoMdPerson className="h-4 w-4" />
                                            </span>
                                            <input
                                                id="email"
                                                name="email"
                                                type="text"
                                                required
                                                className={loginInputClass}
                                                placeholder="Enter User ID"
                                                value={loginData.email}
                                                onChange={(e) => setLoginData({ ...loginData, email: e.target.value })}
                                            />
                                        </div>
                                    </div>
                                </div>

                                <div>
                                    <label htmlFor="password" className={loginLabelClass}>
                                        Password
                                    </label>
                                    <div className={loginInputShellClass}>
                                        <div className="relative ps-[3.25rem] pe-12">
                                            <span className={loginFieldIconClass}>
                                                <RiLockPasswordFill className="h-4 w-4" />
                                            </span>
                                            <input
                                                id="password"
                                                name="password"
                                                type={showPassword ? 'text' : 'password'}
                                                required
                                                className={loginInputClass}
                                                placeholder="Enter Password"
                                                value={loginData.password}
                                                onChange={(e) => setLoginData({ ...loginData, password: e.target.value })}
                                            />
                                            <button
                                                type="button"
                                                aria-label={showPassword ? 'Hide password' : 'Show password'}
                                                className="absolute end-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-white-dark transition hover:bg-slate-100 hover:text-gray-700"
                                                onClick={() => setShowPassword((prev) => !prev)}
                                            >
                                                {showPassword ? <IoEyeOff className="h-4 w-4" /> : <IoEye className="h-4 w-4" />}
                                            </button>
                                        </div>
                                    </div>
                                </div>

                                <div className="flex justify-end">
                                    <button
                                        type="button"
                                        className="text-sm font-semibold text-primary hover:underline"
                                        onClick={() => setShowForgotPassword(true)}
                                    >
                                        Forgot password?
                                    </button>
                                </div>

                                <LoginCaptcha
                                    key={captchaResetKey}
                                    onVerifiedChange={setCaptchaVerified}
                                    onLockoutChange={setCaptchaLocked}
                                />

                                {/* Submit button with loader when loading is true */}
                                <button
                                    type="submit"
                                    className="btn btn-gradient group relative !mt-1 flex h-11 w-full items-center justify-center overflow-hidden rounded-full border-0 bg-gradient-to-r from-[#ef1262] to-[#4361ee] text-sm font-bold uppercase tracking-wide text-white shadow-[0_14px_28px_-10px_rgba(239,18,98,0.55)] transition hover:shadow-[0_16px_32px_-8px_rgba(67,97,238,0.45)] disabled:cursor-not-allowed disabled:from-slate-300 disabled:to-slate-400 disabled:shadow-none"
                                    onClick={(e) => handleSubmit(e)}
                                    disabled={loading || captchaLocked || !captchaVerified}
                                >
                                    {loading ? (
                                        <div className="inline-block h-5 w-5 animate-spin rounded-full border-4 border-solid border-white border-r-transparent" role="status">
                                            <span className="clip-rect(0,0,0,0) absolute -m-px h-px w-px overflow-hidden whitespace-nowrap border-0 p-0">Loading...</span>
                                        </div>
                                    ) : (
                                        <>
                                            <FaCheck className="mr-2 h-4 w-4 transition group-enabled:group-hover:scale-110" />
                                            Sign in
                                        </>
                                    )}
                                </button>
                            </form>
                            </div>
                        </div>
                        <p className="relative shrink-0 border-t border-slate-200/80 bg-white/40 px-4 py-2 text-center text-xs backdrop-blur-sm dark:border-white/10 dark:bg-black/20 dark:text-white">
                            © {new Date().getFullYear()}. Berger Paints All Rights Reserved.
                        </p>
                    </div>
                </div>
            </div>
            <ForgotPasswordModal isOpen={showForgotPassword} onClose={() => setShowForgotPassword(false)} />
            <ForceChangePasswordModal
                isOpen={showForceChangePassword}
                onClose={() => setShowForceChangePassword(false)}
                userId={forceChangeUser.userId}
                mobileNo={forceChangeUser.mobileNo}
            />
        </div>
    );
};

export default Login