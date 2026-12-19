import React from "react";
import { Link, useNavigate } from "react-router-dom";
import appLogo from "@/assets/images/app_logo.png";

const footerLinks = {
  Product: [
    { label: "Features", href: "/#features" },
    { label: "How It Works", href: "/#how-it-works" },
    { label: "Languages", href: "/#languages" },
    { label: "About", href: "/about" },
  ],
  Legal: [
    { label: "Privacy Policy", href: "/privacy" },
    { label: "Terms of Service", href: "/terms" },
  ],
  Support: [
    { label: "Contact", href: "mailto:support@pharmavision.app" },
    { label: "Get Started", href: "/login" },
  ],
};

export default function LandingFooter() {
  const navigate = useNavigate();

  const handleLinkClick = (href) => {
    if (href.startsWith("/#")) {
      navigate("/");
      setTimeout(() => {
        const el = document.getElementById(href.slice(2));
        if (el) el.scrollIntoView({ behavior: "smooth" });
      }, 200);
    }
  };

  return (
    <footer className="bg-slate-900 text-slate-400 pt-14 pb-8">
      <div className="max-w-6xl mx-auto px-5 sm:px-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10 pb-12 border-b border-slate-800">
          {/* Brand */}
          <div className="sm:col-span-2 lg:col-span-1 space-y-4">
            <Link to="/" className="inline-flex items-center gap-2.5 group">
              <img
                src={appLogo}
                alt="PharmaVision"
                className="h-8 w-8 rounded-lg object-contain brightness-90"
              />
              <span className="font-bold text-white text-[15px] tracking-tight group-hover:text-blue-400 transition-colors">
                PharmaVision
              </span>
            </Link>
            <p className="text-sm leading-relaxed text-slate-500 max-w-[220px]">
              Deep Neural Network medicine intelligence pipeline. Multilingual. Accessible. Zero-Shot Inference.
            </p>
          </div>

          {/* Link groups */}
          {Object.entries(footerLinks).map(([group, links]) => (
            <div key={group} className="space-y-4">
              <h3 className="text-xs font-semibold uppercase tracking-widest text-slate-500">
                {group}
              </h3>
              <ul className="space-y-3">
                {links.map((link) => (
                  <li key={link.label}>
                    {link.href.startsWith("mailto:") ? (
                      <a
                        href={link.href}
                        className="text-sm hover:text-white transition-colors"
                      >
                        {link.label}
                      </a>
                    ) : link.href.startsWith("/#") ? (
                      <button
                        onClick={() => handleLinkClick(link.href)}
                        className="text-sm hover:text-white transition-colors text-left cursor-pointer"
                      >
                        {link.label}
                      </button>
                    ) : (
                      <Link
                        to={link.href}
                        className="text-sm hover:text-white transition-colors"
                      >
                        {link.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Bottom bar */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600">
          <p>© {new Date().getFullYear()} PharmaVision. All rights reserved.</p>
          <p>Built with ♥ for accessible healthcare</p>
        </div>
      </div>
    </footer>
  );
}
