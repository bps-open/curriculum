/** Router-independent BPS interaction recipes, consumed by both React apps. */
export const buttonBaseClass = 'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-control font-bold tracking-[0.04em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:bg-muted disabled:text-bps-gray-400 disabled:border-transparent [&_svg]:size-4 [&_svg]:shrink-0';
export const buttonVariantConfig = {
  variants: {
    variant: {
      default: 'bg-primary text-primary-foreground hover:bg-primary-hover',
      secondary: 'bg-secondary text-secondary-foreground hover:bg-secondary-hover',
      outline: 'border border-input bg-background hover:bg-accent hover:text-accent-foreground',
      ghost: 'hover:bg-accent hover:text-accent-foreground',
      destructive: 'bg-destructive text-destructive-foreground hover:bg-destructive/90',
      link: 'h-auto px-0 text-link underline-offset-4 hover:underline',
    },
    size: {xs: 'h-9 px-3.5 text-sm', sm: 'h-10 px-4 text-sm', default: 'h-[var(--button-h,44px)] px-[var(--button-px,20px)] text-[length:var(--button-font,16px)]', lg: 'h-14 px-8 text-base', icon: 'size-[var(--button-h,44px)]', 'icon-xs': 'size-9'},
  },
  defaultVariants: {variant: 'default', size: 'default'},
};
export const navigationItemClass = 'group relative flex min-h-11 items-center gap-3 rounded-control px-3 text-sm text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none data-[status=active]:bg-muted data-[status=active]:font-bold data-[status=active]:text-foreground';
export const desktopNavigation = Object.freeze({rail: 72, context: 248, breakpoint: 1024});
export function buttonClasses(variant = 'default', size = 'default') {
  return [buttonBaseClass, buttonVariantConfig.variants.variant[variant], buttonVariantConfig.variants.size[size]].join(' ');
}
