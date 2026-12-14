import React from 'react';

const CHARACTER_IMAGE_MAP: Record<string, string> = {
  bal_hanuman: '/assets/aistudio/image_9335cc0b.png',
  hanuman_hero: '/assets/aistudio/Screenshot__757__1127c129.png',
  sita: '/assets/aistudio/Screenshot__761__94032d67.png',
  arjun: '/assets/aistudio/Screenshot__764__fe8ce127.png',
  krishna: '/assets/aistudio/Screenshot__760__bab277bd.png',
  shiva: '/assets/aistudio/Screenshot__762__d312bc49.png',
  nova: '/assets/aistudio/image_9335cc0b.png',
  garuda: '/assets/aistudio/Screenshot__758__aeeb0a75.png',
  airavata: '/assets/aistudio/Screenshot__763__8a849608.png',
  hamsa: '/assets/aistudio/Screenshot__756__791e84f1.png',
  bug_boss: '/assets/aistudio/Screenshot__762__d312bc49.png',
  golden_trophy: '/assets/aistudio/Screenshot__764__fe8ce127.png',
  garuda_companion: '/assets/aistudio/Screenshot__758__aeeb0a75.png',
  airavata_companion: '/assets/aistudio/Screenshot__763__8a849608.png',
  hamsa_companion: '/assets/aistudio/Screenshot__756__791e84f1.png',
  phoenix: '/assets/aistudio/Screenshot__760__bab277bd.png',
  pegasus: '/assets/aistudio/Screenshot__758__aeeb0a75.png',
  dragon: '/assets/aistudio/Screenshot__762__d312bc49.png',
};

export function ExactCharacterImage({
  characterKey,
  className = 'w-full h-full object-contain rounded-2xl shadow-2xl',
  alt = 'Character Art',
  onClick,
}: {
  characterKey: string;
  className?: string;
  alt?: string;
  onClick?: () => void;
}) {
  const imgSrc = CHARACTER_IMAGE_MAP[characterKey] || '/assets/aistudio/image_9335cc0b.png';
  return (
    <div 
      className="relative group cursor-pointer overflow-hidden rounded-2xl flex items-center justify-center p-1 transition-all duration-300 hover:scale-[1.02]" 
      onClick={onClick}
    >
      <div className="absolute -inset-1 bg-gradient-to-r from-amber-500/40 via-purple-500/40 to-cyan-500/40 rounded-2xl blur-lg opacity-70 group-hover:opacity-100 transition duration-500 animate-pulse" />
      <img
        src={imgSrc}
        alt={alt}
        className={`relative z-10 w-full h-full object-contain drop-shadow-2xl transition-transform duration-700 group-hover:scale-105 ${className}`}
      />
    </div>
  );
}
