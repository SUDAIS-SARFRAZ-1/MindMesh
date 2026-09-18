import React from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';

const Hero = ({ onNavigate }) => {
  return (
    <div className="relative pt-36 pb-24 lg:pt-44 lg:pb-32 overflow-hidden isolate bg-white">

      {/* --- Animated mesh gradient background --- */}
      <div className="absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute -top-10 left-0 w-[760px] h-[760px] bg-brand-purple/20 rounded-full blur-[120px] animate-blob" />
        <div className="absolute top-0 right-0 w-[620px] h-[620px] bg-brand-blue/20 rounded-full blur-[110px] animate-blob" style={{ animationDelay: '3s' }} />
        <div className="absolute bottom-0 left-1/3 w-[760px] h-[560px] bg-orange-500/15 rounded-full blur-[130px] animate-blob" style={{ animationDelay: '6s' }} />
        <div className="absolute bottom-20 right-24 w-[380px] h-[380px] bg-cyan-400/20 rounded-full blur-[90px] animate-blob" style={{ animationDelay: '9s' }} />
        <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-30 mix-blend-soft-light" />
      </div>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center relative z-10">

        {/* Badge */}
        <div className="flex justify-center mb-7 animate-fade-in-up">
          <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-brand-lightPurple/80 border border-brand-purple/20 text-brand-purple text-sm font-semibold backdrop-blur-sm">
            <Sparkles size={15} /> Powered by specialized AI agents
          </span>
        </div>

        {/* Headline */}
        <h1 className="text-5xl md:text-7xl font-extrabold tracking-tight text-neutral-900 mb-6 leading-[1.05] animate-fade-in-up-1">
          Project Management,
          <br />
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-brand-blue via-brand-purple to-orange-500 animate-gradient">
            on Autopilot.
          </span>
        </h1>

        {/* Sub-headline */}
        <p className="mt-6 text-lg md:text-xl text-neutral-600 max-w-2xl mx-auto mb-10 leading-relaxed animate-fade-in-up-2">
          MindMesh turns your meeting audio and requirement docs into Jira-ready sprint
          plans — epics, stories, and tasks — cutting admin overhead by up to 80%.
        </p>

        {/* CTAs */}
        <div className="flex flex-col sm:flex-row gap-4 justify-center items-center animate-fade-in-up-3">
          <button
            onClick={() => onNavigate('signup')}
            className="group flex items-center gap-2 px-8 py-4 bg-brand-blue hover:bg-brand-darkBlue text-white rounded-xl font-semibold text-lg shadow-lg shadow-brand-blue/20 hover:shadow-brand-blue/40 transition-all hover:-translate-y-0.5"
          >
            Get Started Free
            <ArrowRight size={20} className="group-hover:translate-x-1 transition-transform" />
          </button>
          <a
            href="#how-it-works"
            className="flex items-center gap-2 px-8 py-4 bg-white/70 hover:bg-white text-neutral-700 border border-neutral-200 rounded-xl font-semibold text-lg shadow-sm hover:shadow-md transition-all backdrop-blur-sm"
          >
            See How It Works
          </a>
        </div>

        {/* Social proof */}
        <div className="mt-20 pt-8 border-t border-neutral-200/60 animate-fade-in-up-4">
          <p className="text-sm text-neutral-500 font-medium mb-6 tracking-wide uppercase">Powered by Next-Gen AI</p>
          <div className="flex flex-wrap justify-center gap-x-12 gap-y-4 opacity-60 grayscale hover:grayscale-0 transition-all duration-500 items-center">
            {['OpenAI', 'Whisper', 'Gemini', 'React', 'Jira'].map((n) => (
              <span key={n} className="font-bold text-2xl text-neutral-700">{n}</span>
            ))}
          </div>
        </div>

      </div>
    </div>
  );
};

export default Hero;
