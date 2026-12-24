export type ButtonVariant = 'default' | 'secondary' | 'outline' | 'ghost' | 'destructive' | 'link';
export type ButtonSize = 'xs' | 'sm' | 'default' | 'lg' | 'icon' | 'icon-xs';
export const buttonBaseClass: string;
export const buttonVariantConfig: {
  variants: { variant: Record<ButtonVariant, string>; size: Record<ButtonSize, string> };
  defaultVariants: { variant: 'default'; size: 'default' };
};
export const navigationItemClass: string;
export const desktopNavigation: Readonly<{rail:72;context:248;breakpoint:1024}>;
export function buttonClasses(variant?: ButtonVariant, size?: ButtonSize): string;
