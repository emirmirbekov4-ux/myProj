import React, { Suspense, useMemo, useState, useEffect } from 'react';
import { Canvas } from '@react-three/fiber';
import { useGLTF, OrbitControls, Stage, Environment, ContactShadows, Float } from '@react-three/drei';
import { EffectComposer, Bloom } from '@react-three/postprocessing';
import './App.css';

function Model({ url }) {
  const { scene } = useGLTF(url);

  useMemo(() => {
    scene.traverse((node) => {
      if (node.isMesh) {
        node.castShadow = true;
        node.receiveShadow = true;
      }
    });
  }, [scene]);

  return ( <primitive object={scene} rotation={[0, 0, Math.PI / 16]} /> );
}

function PCViewer({ modelUrl }) {
  return (
    <div className="viewer-frame">
      <Canvas shadows camera={{ position: [0, 0, 8], fov: 40 }}>
        <Environment preset="city" />
        <Suspense fallback={null}>
          <Float speed={2} rotationIntensity={0.5} floatIntensity={0.5}>
            <Stage intensity={0.5} environment="city" adjustCamera={false}>
              <Model url={modelUrl} />
            </Stage>
          </Float>
        </Suspense>
        <EffectComposer>
          <Bloom luminanceThreshold={0.5} mipmapBlur intensity={0.4} radius={0.3} />
        </EffectComposer>
        <ContactShadows position={[0, -2, 0]} opacity={0.5} scale={10} blur={2.5} far={4} />
        <OrbitControls enableDamping={true} dampingFactor={0.05} minPolarAngle={Math.PI / 4} maxPolarAngle={Math.PI / 1.5} autoRotate={true} autoRotateSpeed={0.8} enableZoom={true} enablePan={false} makeDefault />
      </Canvas>
    </div>
  );
}

export default function App() {
  const [hardware, setHardware] = useState({ gpus: [], cpus: [] });
  const [activeTab, setActiveTab] = useState('builder'); 
  const [theme, setTheme] = useState(localStorage.getItem('appTheme') || 'theme-dark');

  const [config, setConfig] = useState({ gpu: '', cpu: '', ram: '16' });
  const [benchmark, setBenchmark] = useState(null);
  const [isTesting, setIsTesting] = useState(false);

  const [compA, setCompA] = useState({ gpu: '', cpu: '' });
  const [compB, setCompB] = useState({ gpu: '', cpu: '' });
  const [compResults, setCompResults] = useState(null);
  const [isComparing, setIsComparing] = useState(false);

  const [selectedModel, setSelectedModel] = useState(0);
  const models3D = [
    { name: "SYS_MODEL_01", url: "/model.glb" },
    { name: "SYS_MODEL_02", url: "/model2.glb" },
    { name: "SYS_MODEL_03", url: "/model3.glb" }
  ];

  useEffect(() => {
    document.body.className = theme;
    localStorage.setItem('appTheme', theme);
  }, [theme]);

  useEffect(() => {
    fetch('http://localhost:5000/api/hardware')
      .then(res => res.json())
      .then(data => {
        setHardware(data);
        if (data.gpus.length && !config.gpu) {
          setConfig({ gpu: data.gpus[0].name, cpu: data.cpus[0].name, ram: '16' });
          setCompA({ gpu: data.gpus[0].name, cpu: data.cpus[0].name });
          setCompB({ gpu: data.gpus[1]?.name || data.gpus[0].name, cpu: data.cpus[0].name });
        }
      });
  }, []);

  const toggleTheme = () => {
    setTheme(prev => prev === 'theme-dark' ? 'theme-light' : 'theme-dark');
  };

  const formatPrice = (price) => new Intl.NumberFormat('ru-RU').format(price) + ' KGS';

  const runTest = async () => {
    if (!config.gpu) return;
    setIsTesting(true);
    try {
      const res = await fetch(`http://localhost:5000/api/benchmark/custom`, {
        method: 'POST', 
        headers: { 'Content-Type': 'application/json' }, 
        body: JSON.stringify(config)
      });
      setBenchmark(await res.json());
    } catch (e) { 
      alert("[ ERROR ] Соединение с сервером прервано."); 
    }
    setIsTesting(false);
  };

  const runCompare = async () => {
    setIsComparing(true);
    try {
      const [resA, resB] = await Promise.all([
        fetch(`http://localhost:5000/api/benchmark/custom`, { 
          method: 'POST', 
          headers: { 'Content-Type': 'application/json' }, 
          body: JSON.stringify({ ...compA, ram: '16' }) 
        }),
        fetch(`http://localhost:5000/api/benchmark/custom`, { 
          method: 'POST', 
          headers: { 'Content-Type': 'application/json' }, 
          body: JSON.stringify({ ...compB, ram: '16' }) 
        })
      ]);
      setCompResults({ a: await resA.json(), b: await resB.json() });
    } catch (e) { 
      alert("[ ERROR ] Ошибка при выполнении сравнения."); 
    }
    setIsComparing(false);
  };

  const renderOptGroups = (items) => {
    const grouped = items.reduce((acc, item) => {
      if (!acc[item.brand]) acc[item.brand] = [];
      acc[item.brand].push(item.name); return acc;
    }, {});
    return Object.entries(grouped).map(([brand, names]) => (
      <optgroup key={brand} label={brand}>
        {names.map(n => <option key={n} value={n}>{n}</option>)}
      </optgroup>
    ));
  };

  const renderThermalGraph = () => {
    if (!benchmark || !benchmark.thermal) return null;
    const data = benchmark.thermal;
    const points = data.map((d, i) => `${(i / (data.length - 1)) * 100},${100 - ((d.temp - 30) / 70) * 100}`).join(' ');
    const isThrottling = data[data.length - 1].throttling;
    const limitY = 100 - ((85 - 30) / 70) * 100;

    return (
      <div className="graph-card fade-in">
        <div className="graph-header">
          <h4>ТЕРМАЛЬНЫЙ АНАЛИЗ (STRESS TEST)</h4>
          <span className={`badge ${isThrottling ? 'badge-danger' : 'badge-success'}`}>
            {isThrottling ? '[ WARN ] ТРОТТЛИНГ' : '[ OK ] СТАБИЛЬНО'}
          </span>
        </div>
        <div className="graph-safe-zone"> 
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="graph-svg">
            <line x1="0" y1={limitY} x2="100" y2={limitY} className="limit-line" />
            <polygon points={`0,100 ${points} 100,100`} fill={isThrottling ? 'rgba(239, 68, 68, 0.15)' : 'rgba(37, 99, 235, 0.15)'} />
            <polyline points={points} className="data-line" stroke={isThrottling ? 'var(--red)' : 'var(--accent)'} />
          </svg>
        </div>
      </div>
    );
  };

  const renderBuilder = () => (
    <div className="tab-content fade-in">
      <div className="builder-layout">
        <aside className="controls-card">
          <h3>ПАРАМЕТРЫ СИСТЕМЫ</h3>
          
          <label>ПРОЦЕССОР (CPU)</label>
          <select value={config.cpu} onChange={e => setConfig({ ...config, cpu: e.target.value })}>
            {renderOptGroups(hardware.cpus)}
          </select>
          
          <label>ВИДЕОКАРТА (GPU)</label>
          <select value={config.gpu} onChange={e => setConfig({ ...config, gpu: e.target.value })}>
            {renderOptGroups(hardware.gpus)}
          </select>
          
          <label>ОПЕРАТИВНАЯ ПАМЯТЬ</label>
          <select value={config.ram} onChange={e => setConfig({ ...config, ram: e.target.value })}>
            <option value="8">8 GB [ MIN ]</option>
            <option value="16">16 GB [ OPTIMAL ]</option>
            <option value="32">32 GB [ MAX ]</option>
          </select>
          
          <button className={`btn-primary ${isTesting ? 'loading' : ''}`} onClick={runTest} disabled={isTesting}>
            {isTesting ? 'ИСПОЛНЕНИЕ...' : 'ИНИЦИАЛИЗИРОВАТЬ ТЕСТ'}
          </button>
        </aside>

        <div className="results-area">
          {!benchmark ? (
            <div className="empty-box">[ СИСТЕМА ОЖИДАЕТ ВВОДА ДАННЫХ ]</div>
          ) : (
            <div className="fade-in">
              <div className="stats-header">
                <div className="stat-pill">BOTTLENECK CPU: <strong>{benchmark.system.bottleneck}%</strong></div>
                <div className="stat-pill">TDP УЗЛА: <strong>{benchmark.system.power} W</strong></div>
              </div>
              
              {renderThermalGraph()}

              <div className="games-grid">
                {benchmark.games.map((g, i) => (
                  <div key={i} className="game-card">
                    <div className="g-title">{g.title}</div>
                    <div className="g-fps">{g['1080p'].avg} <span>FPS</span></div>
                    <div className="g-bar-bg">
                      <div className="g-bar-fill" style={{ width: `${Math.min(g['1080p'].avg / 2.5, 100)}%` }}></div>
                    </div>
                    <div className="g-low">LOW 1%: {g['1080p'].low}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  const renderCompare = () => (
    <div className="tab-content fade-in">
      <div className="compare-header">
        <div className="comp-side">
          <h3>КОНФИГУРАЦИЯ [ A ]</h3>
          <select value={compA.cpu} onChange={e => setCompA({ ...compA, cpu: e.target.value })}>
            {renderOptGroups(hardware.cpus)}
          </select>
          <select value={compA.gpu} onChange={e => setCompA({ ...compA, gpu: e.target.value })}>
            {renderOptGroups(hardware.gpus)}
          </select>
        </div>
        
        <button className="btn-vs" onClick={runCompare} disabled={isComparing}>
          {isComparing ? '...' : 'COMPARE'}
        </button>
        
        <div className="comp-side">
          <h3>КОНФИГУРАЦИЯ [ B ]</h3>
          <select value={compB.cpu} onChange={e => setCompB({ ...compB, cpu: e.target.value })}>
            {renderOptGroups(hardware.cpus)}
          </select>
          <select value={compB.gpu} onChange={e => setCompB({ ...compB, gpu: e.target.value })}>
            {renderOptGroups(hardware.gpus)}
          </select>
        </div>
      </div>

      {compResults && (
        <div className="compare-results fade-in">
          {compResults.a.games.map((gA, i) => {
            const gB = compResults.b.games[i];
            const maxFps = Math.max(gA['1080p'].avg, gB['1080p'].avg, 100);
            return (
              <div key={i} className="vs-row">
                <div className="vs-label">{gA.title}</div>
                <div className="vs-bars">
                  <div className="bar-a" style={{ width: `${(gA['1080p'].avg / maxFps) * 100}%` }}>[ A ] {gA['1080p'].avg} FPS</div>
                  <div className="bar-b" style={{ width: `${(gB['1080p'].avg / maxFps) * 100}%` }}>[ B ] {gB['1080p'].avg} FPS</div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  const renderCatalog = () => (
    <div className="tab-content fade-in">
      <div className="catalog-grid">
        {hardware.gpus.map((gpu, i) => (
          <div key={i} className="catalog-card">
            <span className={`brand-tag ${gpu.brand}`}>{gpu.brand}</span>
            <h4>{gpu.name}</h4>
            <div className="spec-row"><span>VRAM:</span> <strong>{gpu.vram}</strong></div>
            <div className="spec-row"><span>TDP:</span> <strong>{gpu.tdp} W</strong></div>
            <div className="price-tag">{formatPrice(gpu.price)}</div>
          </div>
        ))}
      </div>
    </div>
  );

  const render3DViewer = () => (
    <div className="tab-content fade-in">
      <div className="model-switcher">
        {models3D.map((m, idx) => (
          <button 
            key={idx} 
            className={`model-btn ${selectedModel === idx ? 'active' : ''}`} 
            onClick={() => setSelectedModel(idx)}
          >
            {m.name}
          </button>
        ))}
      </div>
      <div className="viewer-container">
        <PCViewer modelUrl={models3D[selectedModel].url} />
      </div>
    </div>
  );

  return (
    <div className={`app-wrapper ${theme}`}>
      <nav className="top-nav">
        <div className="nav-logo">
          <span className="logo-icon">■</span> PC_compare
        </div>
        
        <div className="nav-links">
          <button className={activeTab === 'builder' ? 'active' : ''} onClick={() => setActiveTab('builder')}>[ АНАЛИЗ ]</button>
          <button className={activeTab === 'compare' ? 'active' : ''} onClick={() => setActiveTab('compare')}>[ СРАВНЕНИЕ ]</button>
          <button className={activeTab === 'catalog' ? 'active' : ''} onClick={() => setActiveTab('catalog')}>[ БАЗА ДАННЫХ ]</button>
          <button className={activeTab === '3d' ? 'active' : ''} onClick={() => setActiveTab('3d')}>[ ТОПОЛОГИЯ 3D ]</button>
        </div>

        <div className="nav-actions">
          <button className="btn-icon" onClick={toggleTheme}>
            {theme === 'theme-dark' ? '[ LIGHT ]' : '[ DARK ]'}
          </button>
        </div>
      </nav>

      <div className="main-container">
        <main className="content-area">
          {activeTab === 'builder' && renderBuilder()}
          {activeTab === 'compare' && renderCompare()}
          {activeTab === 'catalog' && renderCatalog()}
          {activeTab === '3d' && render3DViewer()}
        </main>
      </div>
    </div>
  );
}