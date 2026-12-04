import React from 'react';
import { createRoot } from 'react-dom/client';
import { I18nProvider, LanguagePicker, useI18n } from '../src/react.js';
function App() {
 const { t, dir } = useI18n();
 return <main><LanguagePicker /><h1>{t('Welcome')}</h1><aside data-side={dir === 'rtl' ? 'right' : 'left'}>{t('Settings')}</aside><code dir="ltr">hanzo status</code></main>;
}
window.mount = userId => createRoot(document.getElementById('root')).render(<I18nProvider userId={userId} loadCatalog={async code => {
 if(code === 'fr-FR') throw Error('test network error');
 return code === 'ar' ? {Welcome:'مرحبًا',Settings:'الإعدادات',Language:'اللغة'} : {Welcome:'Welcome',Settings:'Settings'};
}}><App /></I18nProvider>);
window.mount(new URL(location.href).searchParams.get('user') || 'alice');
