import {createRoot} from 'react-dom/client';
import {createBrowserRouter,RouterProvider} from 'react-router-dom';
import {Provider} from 'react-redux';
import i18next from 'i18next';
import {initReactI18next} from 'react-i18next';
import i18n from './i18n';
import store from './store';
import {Wandbox} from './components/Wandbox';
import './tailwind.css';
import './styles/wandbox.scss';
import '@vscode/codicons/dist/codicon.css';

import {localCompiler} from './utils/localOptions';
import {readLink} from './utils/fragment';
window.addEventListener("hashchange",e=>{
  if([e.newURL,e.oldURL].some(url=>new URL(url).hash.startsWith("#wb"))) location.reload();
});
const compilers=[localCompiler];
const router=createBrowserRouter([{path:'/',element:<Provider store={store}><Wandbox/></Provider>,
  loader:async()=>({shared:await readLink(),compilerList:{compilers,languages:{'C++':compilers}},permlinkData:null,
    sponsors:{corporate:[],personal:[]},hpplib:[],githubUser:null,env:{}})}]);
i18next.use(initReactI18next).init({...i18n,lng:'ja'}).then(()=>{
  createRoot(document.getElementById('root')!).render(<RouterProvider router={router}/>);
});
