import { Car, Building2, Sparkles } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';

interface LoadingAnimationProps {
  text?: string;
  subtext?: string;
}

export function LoadingAnimation({ text, subtext }: LoadingAnimationProps) {
  const { t, direction } = useLanguage();
  const resolvedText = text ?? t('loadingProcessing');
  const resolvedSubtext = subtext ?? t('loadingProcessingSub');
  return (
    <div className="flex flex-col items-center justify-center py-20 px-4 text-center" dir={direction}>
      <div className="relative flex items-center justify-center w-24 h-24 mb-6">
        {/* Outer Pulsing Glow */}
        <div className="absolute inset-0 rounded-full bg-accent-amber-soft animate-ping" />
        
        {/* Rotating Golden Ring */}
        <div className="absolute inset-0 rounded-full border-4 border-accent-amber/30 border-t-amber-400 animate-spin" />
        
        {/* Inner Pulsing Core */}
        <div className="relative z-10 flex items-center justify-center w-16 h-16 rounded-full bg-bg-surface border border-accent-amber/50 shadow-xl">
          <div className="flex gap-1 items-center text-accent-amber">
            <Car className="w-5 h-5 animate-bounce" />
            <Building2 className="w-5 h-5 animate-bounce delay-150" />
          </div>
        </div>
      </div>

      <div className="space-y-2 max-w-sm">
        <h3 className="text-xl font-black text-ink-primary flex items-center justify-center gap-2">
          <Sparkles className="w-5 h-5 text-accent-amber animate-pulse" />
          {resolvedText}
        </h3>
        <p className="text-sm text-ink-secondary font-medium">
          {resolvedSubtext}
        </p>
      </div>

      {/* Progress Bar Animation */}
      <div className="w-48 h-1.5 bg-bg-muted rounded-full mt-6 overflow-hidden">
        <div className="h-full bg-gradient-to-r from-accent-amber from-accent-amber to-accent-amber rounded-full animate-[shimmer_2s_infinite]" style={{ width: '60%' }} />
      </div>
    </div>
  );
}
