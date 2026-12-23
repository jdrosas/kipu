import { useEffect, useRef, useState } from 'react';
import { Keyboard, type ScrollViewInstance } from 'react-native';

import { space } from '@/theme';

// En Android el teclado se dibuja ENCIMA de la pantalla (no la redimensiona). Este hook guarda su altura
// para sumarla como espacio al final del formulario, y desplaza hasta el final cuando se enfoca un campo
// que queda abajo (el código hex del color). Uso:
//   const { ref: scrollRef, bottomSpace, onInputFocus, onInputBlur } = useKeyboardScroll();
//   <ScrollView ref={scrollRef} contentContainerStyle={{ paddingBottom: bottomSpace }}>
//   <ColorPicker onInputFocus={onInputFocus} onInputBlur={onInputBlur} />
// IMPORTANTE: desestructurar siempre. Si se usa como objeto (kb.ref, kb.bottomSpace…), el lint del
// compilador de React marca todo el objeto como una referencia y da errores en cada propiedad.
export function useKeyboardScroll() {
  // Callback ref guardada en estado: así ningún `ref` mutable se lee durante el render.
  const [scrollView, setScrollView] = useState<ScrollViewInstance | null>(null);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const scrollOnShow = useRef(false); // true mientras el campo del color hex tiene el foco

  useEffect(() => {
    const scrollToEnd = () => scrollView?.scrollToEnd({ animated: true });
    const show = Keyboard.addListener('keyboardDidShow', (e) => {
      setKeyboardHeight(e.endCoordinates.height);
      if (scrollOnShow.current) setTimeout(scrollToEnd, 50); // espera a que el espacio extra se pinte
    });
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, [scrollView]);

  return {
    ref: setScrollView,
    bottomSpace: space.md + keyboardHeight,
    onInputFocus: () => {
      scrollOnShow.current = true;
      if (Keyboard.isVisible()) setTimeout(() => scrollView?.scrollToEnd({ animated: true }), 50); // el teclado ya estaba abierto
    },
    onInputBlur: () => {
      scrollOnShow.current = false;
    },
  };
}
