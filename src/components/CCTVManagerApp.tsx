import React, { useEffect, useRef, useState } from "react";

// CCTVManagerApp - Single-file React component (TypeScript-friendly)
// This file replaces the README that accidentally became a code file.
// It is written to avoid literal backslash sequences that previously caused
// the canvas update process to fail when inserting the file content.

type Project = {
  id: string;
  name: string;
  client: string;
  location: string;
};

type CameraRow = {
  no: number;
  location: string;
  model: string;
  ip: string;
  status: string;
};

export default function CCTVManagerApp(): JSX.Element {
  const [project, setProject] = useState<Project>({ id: "", name: "", client: "", location: "" });
  const [projects, setProjects] = useState<Project[]>(() => {
    try {
      const raw = localStorage.getItem("cctv_projects_list");
      if (!raw) return [];
      return JSON.parse(raw) as Project[];
    } catch (e) {
      return [];
    }
  });

  const [activeDoc, setActiveDoc] = useState<"checklist" | "acta" | "layout" | "mantenimiento" | "visita">(
    "checklist"
  );

  // Checklist state
  const [checklistDate, setChecklistDate] = useState<string>("");
  const [checklistTech, setChecklistTech] = useState<string>("");
  const [cameras, setCameras] = useState<CameraRow[]>([]);

  // Acta state
  const [actaDate, setActaDate] = useState<string>("");
  const [actaTotal, setActaTotal] = useState<string>("");
  const [actaObs, setActaObs] = useState<string>("");

  // Layout state
  const [layoutImage, setLayoutImage] = useState<string | null>(null);
  const [layoutTable, setLayoutTable] = useState<CameraRow[]>([]);

  // Mantenimiento state
  const [mantDate, setMantDate] = useState<string>("");
  const [mantTech, setMantTech] = useState<string>("");
  const [mantRows, setMantRows] = useState<{ component: string; state: string; action: string }[]>([]);

  // Visita state
  const [visitaDate, setVisitaDate] = useState<string>("");
  const [visitaResponsible, setVisitaResponsible] = useState<string>("");
  const [visitaObs, setVisitaObs] = useState<string[]>([]);
  const [visitaTempObs, setVisitaTempObs] = useState<string>("");

  // Signature canvas
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [sigDataUrl, setSigDataUrl] = useState<string | null>(null);
  const drawing = useRef(false);

  useEffect(() => {
    // Persist project list whenever it changes
    localStorage.setItem("cctv_projects_list", JSON.stringify(projects));
  }, [projects]);

  useEffect(() => {
    // Setup pointer events for the signature canvas
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.lineWidth = 2;
    ctx.lineCap = "round";

    const resize = () => {
      // keep internal canvas size in sync with CSS size for sharpness
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.floor(rect.width * window.devicePixelRatio);
      canvas.height = Math.floor(rect.height * window.devicePixelRatio);
      ctx.setTransform(window.devicePixelRatio, 0, 0, window.devicePixelRatio, 0, 0);
      ctx.lineWidth = 2;
      ctx.lineCap = "round";
    };

    resize();
    window.addEventListener("resize", resize);

    const getXY = (ev: PointerEvent) => ({ x: ev.clientX - canvas.getBoundingClientRect().left, y: ev.clientY - canvas.getBoundingClientRect().top });

    const onPointerDown = (ev: PointerEvent) => {
      // capture pointer so we keep receiving move/up events
      (canvas as HTMLCanvasElement).setPointerCapture(ev.pointerId);
      drawing.current = true;
      const p = getXY(ev);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
    };

    const onPointerMove = (ev: PointerEvent) => {
      if (!drawing.current) return;
      const p = getXY(ev);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    };

    const onPointerUp = (_ev: PointerEvent) => {
      drawing.current = false;
      try {
        const data = canvas.toDataURL("image/png");
        setSigDataUrl(data);
      } catch (_e) {
        // ignore
      }
    };

    canvas.addEventListener("pointerdown", onPointerDown as EventListener);
    canvas.addEventListener("pointermove", onPointerMove as EventListener);
    canvas.addEventListener("pointerup", onPointerUp as EventListener);
    canvas.addEventListener("pointercancel", onPointerUp as EventListener);

    return () => {
      window.removeEventListener("resize", resize);
      canvas.removeEventListener("pointerdown", onPointerDown as EventListener);
      canvas.removeEventListener("pointermove", onPointerMove as EventListener);
      canvas.removeEventListener("pointerup", onPointerUp as EventListener);
      canvas.removeEventListener("pointercancel", onPointerUp as EventListener);
    };
  }, []);

  const clearSignature = () => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    setSigDataUrl(null);
  };

  // Project handlers
  const createNewProject = () => {
    const id = String(Date.now());
    const p: Project = { id, name: "Nuevo proyecto", client: "", location: "" };
    setProject(p);
    setProjects((prev) => [p, ...prev]);
    // initialize empty saved data
    localStorage.setItem(`cctv_project_data_${id}`, JSON.stringify({}));
  };

  const saveProjectMeta = () => {
    if (!project.name) {
      alert("Ingrese nombre de proyecto");
      return;
    }
    setProjects((prev) => {
      const found = prev.find((x) => x.id === project.id);
      if (found) return prev.map((x) => (x.id === project.id ? project : x));
      return [project, ...prev];
    });
    alert("Meta del proyecto guardada localmente.");
  };

  const loadProject = (p: Project) => {
    setProject(p);
    // try to load saved data
    const raw = localStorage.getItem(`cctv_project_data_${p.id}`);
    if (!raw) return;
    try {
      const data = JSON.parse(raw);
      if (data.checklist) {
        setChecklistDate(data.checklist.date || "");
        setChecklistTech(data.checklist.tech || "");
        setCameras(data.checklist.cameras || []);
      }
      if (data.acta) {
        setActaDate(data.acta.date || "");
        setActaTotal(data.acta.total || "");
        setActaObs(data.acta.obs || "");
      }
      if (data.layout) {
        setLayoutImage(data.layout.image || null);
        setLayoutTable(data.layout.table || []);
      }
      if (data.mantenimiento) {
        setMantDate(data.mantenimiento.date || "");
        setMantTech(data.mantenimiento.tech || "");
        setMantRows(data.mantenimiento.rows || []);
      }
      if (data.visita) {
        setVisitaDate(data.visita.date || "");
        setVisitaResponsible(data.visita.responsible || "");
        setVisitaObs(data.visita.obs || []);
      }
      if (data.signature) setSigDataUrl(data.signature);
    } catch (_e) {
      // ignore parse errors
    }
  };

  const saveAllData = () => {
    if (!project.id) {
      alert("Selecciona o crea un proyecto primero.");
      return;
    }
    const payload = {
      checklist: { date: checklistDate, tech: checklistTech, cameras },
      acta: { date: actaDate, total: actaTotal, obs: actaObs },
      layout: { image: layoutImage, table: layoutTable },
      mantenimiento: { date: mantDate, tech: mantTech, rows: mantRows },
      visita: { date: visitaDate, responsible: visitaResponsible, obs: visitaObs },
      signature: sigDataUrl || null,
      meta: project,
    };
    localStorage.setItem(`cctv_project_data_${project.id}`, JSON.stringify(payload));
    alert("Todos los datos del proyecto se han guardado localmente.");
  };

  const exportJSON = () => {
    if (!project.id) return alert("Guardar proyecto antes de exportar.");
    const raw = localStorage.getItem(`cctv_project_data_${project.id}`);
    if (!raw) return alert("No hay datos guardados para este proyecto.");
    const blob = new Blob([raw], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const safeName = (project.name || "project").trim().split(" ").filter(Boolean).join("_");
    a.download = `${safeName}_cctv_data.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportPDF = async () => {
    try {
      const mod = await import("jspdf");
      const { jsPDF } = mod as any;
      const doc = new jsPDF();
      doc.setFontSize(12);
      doc.text(`Proyecto: ${project.name || "-"}`, 10, 10);
      doc.text(`Cliente: ${project.client || "-"}`, 10, 18);
      doc.text(`Documento: ${activeDoc}`, 10, 26);

      let y = 40;
      if (activeDoc === "checklist") {
        doc.text(`Fecha: ${checklistDate || "-"}`, 10, y); y += 8;
        doc.text(`Técnico: ${checklistTech || "-"}`, 10, y); y += 12;
        doc.text(`Cámaras:`, 10, y); y += 8;
        cameras.forEach((c, i) => {
          doc.text(`${i + 1}. ${c.location || "-"} - ${c.model || "-"} - IP: ${c.ip || "-"}`, 12, y);
          y += 8;
          if (y > 270) { doc.addPage(); y = 20; }
        });
      } else if (activeDoc === "acta") {
        doc.text(`Fecha: ${actaDate || "-"}`, 10, y); y += 8;
        doc.text(`Total cámaras: ${actaTotal || "-"}`, 10, y); y += 8;
        doc.text(`Observaciones:`, 10, y); y += 6;
        const lines = doc.splitTextToSize(actaObs || "-", 180);
        doc.text(lines, 10, y);
      } else if (activeDoc === "layout") {
        doc.text(`Cámaras en tabla: ${layoutTable.length}`, 10, y); y += 8;
        for (const [i, c] of layoutTable.entries()) {
          doc.text(`${i + 1}. ${c.location || "-"} | ${c.model || "-"} | ${c.ip || "-"}`, 10, y); y += 8;
          if (y > 270) { doc.addPage(); y = 20; }
        }
        if (layoutImage) {
          try {
            doc.addPage();
            doc.addImage(layoutImage, "JPEG", 10, 10, 180, 160);
          } catch (_e) {
            // ignore image errors
          }
        }
      } else if (activeDoc === "mantenimiento") {
        doc.text(`Fecha: ${mantDate || "-"} - Técnico: ${mantTech || "-"}`, 10, y); y += 12;
        mantRows.forEach((r, i) => { doc.text(`${i + 1}. ${r.component} - ${r.state} - ${r.action}`, 10, y); y += 8; });
      } else if (activeDoc === "visita") {
        doc.text(`Fecha: ${visitaDate || "-"} - Responsable: ${visitaResponsible || "-"}`, 10, y); y += 12;
        visitaObs.forEach((o, i) => { doc.text(`${i + 1}. ${o}`, 10, y); y += 8; });
      }

      if (sigDataUrl) {
        doc.addPage();
        try {
          doc.addImage(sigDataUrl, "PNG", 15, 40, 180, 60);
        } catch (_e) {
          // ignore
        }
      }

      const safeName = (project.name || "project").trim().split(" ").filter(Boolean).join("_");
      doc.save(`${safeName}_${activeDoc}.pdf`);
    } catch (_err) {
      alert("La generación de PDF requiere instalar la dependencia 'jspdf' en el proyecto. Usa: npm install jspdf");
    }
  };

  // Handlers for layout image upload
  const onLayoutImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      setLayoutImage(String(reader.result || null));
    };
    reader.readAsDataURL(f);
  };

  // Simple helpers to add rows
  const addCameraRow = () => setCameras((prev) => [...prev, { no: prev.length + 1, location: "", model: "", ip: "", status: "OK" }]);
  const removeCameraRow = () => setCameras((prev) => prev.slice(0, -1));

  const addLayoutRow = () => setLayoutTable((prev) => [...prev, { no: prev.length + 1, location: "", model: "", ip: "", status: "OK" }]);

  const addMantRow = () => setMantRows((prev) => [...prev, { component: "", state: "OK", action: "" }]);

  const addVisitaObs = () => {
    if (!visitaTempObs.trim()) return;
    setVisitaObs((p) => [...p, visitaTempObs.trim()]);
    setVisitaTempObs("");
  };

  return (
    <div className="min-h-screen p-4 bg-gray-50">
      <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-6">
        <aside className="md:col-span-1 bg-white p-4 rounded shadow">
          <h2 className="text-lg font-semibold mb-3">Proyectos</h2>
          <input className="w-full border p-2 mb-2 rounded" value={project.name} onChange={(e) => setProject({ ...project, name: e.target.value })} placeholder="Nombre del proyecto" />
          <input className="w-full border p-2 mb-2 rounded" value={project.client} onChange={(e) => setProject({ ...project, client: e.target.value })} placeholder="Cliente" />
          <input className="w-full border p-2 mb-2 rounded" value={project.location} onChange={(e) => setProject({ ...project, location: e.target.value })} placeholder="Ubicación" />
          <div className="flex gap-2">
            <button onClick={saveProjectMeta} className="flex-1 bg-blue-600 text-white p-2 rounded">Guardar</button>
            <button onClick={createNewProject} className="flex-1 border p-2 rounded">Nuevo</button>
          </div>

          <hr className="my-3" />
          <div className="space-y-2 max-h-48 overflow-auto">
            {projects.map((p) => (
              <div key={p.id} className="p-2 border rounded flex justify-between items-center">
                <div>
                  <div className="font-medium">{p.name}</div>
                  <div className="text-xs">{p.client} • {p.location}</div>
                </div>
                <div>
                  <button onClick={() => loadProject(p)} className="text-sm text-blue-600">Abrir</button>
                </div>
              </div>
            ))}
          </div>

          <hr className="my-3" />
          <label className="block mb-1">Documento</label>
          <select value={activeDoc} onChange={(e) => setActiveDoc(e.target.value as any)} className="w-full border p-2 rounded mb-2">
            <option value="checklist">Checklist</option>
            <option value="acta">Acta de entrega</option>
            <option value="layout">Layout de cámaras</option>
            <option value="mantenimiento">Mantenimiento</option>
            <option value="visita">Visita previa</option>
          </select>

          <div className="flex gap-2">
            <button onClick={saveAllData} className="flex-1 bg-green-600 text-white p-2 rounded">Guardar todo</button>
            <button onClick={exportJSON} className="flex-1 border p-2 rounded">Exportar JSON</button>
          </div>
          <button onClick={exportPDF} className="w-full mt-2 bg-indigo-600 text-white p-2 rounded">Exportar PDF</button>
        </aside>

        <main className="md:col-span-3 bg-white p-6 rounded shadow">
          <h1 className="text-xl font-bold mb-4">{activeDoc === "checklist" ? "Checklist de instalación" : activeDoc === "acta" ? "Acta de entrega" : activeDoc === "layout" ? "Layout de cámaras" : activeDoc === "mantenimiento" ? "Mantenimiento preventivo" : "Visita técnica previa"}</h1>

          {activeDoc === "checklist" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                <input type="date" className="border p-2 rounded" value={checklistDate} onChange={(e) => setChecklistDate(e.target.value)} />
                <input className="border p-2 rounded" placeholder="Técnico responsable" value={checklistTech} onChange={(e) => setChecklistTech(e.target.value)} />
                <div />
              </div>

              <div>
                <h3 className="font-medium">Cámaras</h3>
                <table className="w-full border mt-2">
                  <thead className="bg-gray-100"><tr><th className="p-2">N.º</th><th className="p-2">Ubicación</th><th className="p-2">Modelo</th><th className="p-2">IP</th><th className="p-2">Estado</th></tr></thead>
                  <tbody>
                    {cameras.map((c, i) => (
                      <tr key={i} className="border-t">
                        <td className="p-2">{c.no}</td>
                        <td className="p-2"><input className="w-full" value={c.location} onChange={(e) => { const arr = [...cameras]; arr[i].location = e.target.value; setCameras(arr); }} /></td>
                        <td className="p-2"><input className="w-full" value={c.model} onChange={(e) => { const arr = [...cameras]; arr[i].model = e.target.value; setCameras(arr); }} /></td>
                        <td className="p-2"><input className="w-full" value={c.ip} onChange={(e) => { const arr = [...cameras]; arr[i].ip = e.target.value; setCameras(arr); }} /></td>
                        <td className="p-2"><select value={c.status} onChange={(e) => { const arr = [...cameras]; arr[i].status = e.target.value; setCameras(arr); }} className="w-full"><option>OK</option><option>Pendiente</option></select></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="flex gap-2 mt-2">
                  <button onClick={addCameraRow} className="px-3 py-1 border rounded">Agregar cámara</button>
                  <button onClick={removeCameraRow} className="px-3 py-1 border rounded">Quitar última</button>
                </div>
              </div>

              <div className="flex gap-2">
                <button onClick={saveAllData} className="bg-blue-600 text-white px-4 py-2 rounded">Guardar Checklist</button>
                <button onClick={exportPDF} className="px-4 py-2 border rounded">Exportar PDF</button>
              </div>
            </div>
          )}

          {activeDoc === "acta" && (
            <div className="space-y-3">
              <div className="grid md:grid-cols-3 gap-2">
                <input type="date" className="border p-2 rounded" value={actaDate} onChange={(e) => setActaDate(e.target.value)} />
                <input className="border p-2 rounded" placeholder="Total cámaras" value={actaTotal} onChange={(e) => setActaTotal(e.target.value)} />
                <div />
              </div>
              <textarea className="w-full border p-2 rounded" rows={4} placeholder="Observaciones" value={actaObs} onChange={(e) => setActaObs(e.target.value)} />

              <div>
                <h4 className="font-medium">Firmas (captura en dispositivo)</h4>
                <div className="border p-2 rounded">
                  <canvas ref={canvasRef} style={{ width: "100%", height: 80 }} />
                  <div className="mt-2"><button onClick={clearSignature} className="px-3 py-1 border rounded">Borrar firma</button></div>
                </div>
              </div>

              <div className="flex gap-2">
                <button onClick={saveAllData} className="bg-blue-600 text-white px-4 py-2 rounded">Guardar Acta</button>
                <button onClick={exportPDF} className="px-4 py-2 border rounded">Exportar PDF</button>
              </div>
            </div>
          )}

          {activeDoc === "layout" && (
            <div className="space-y-4">
              <div>
                <label className="block mb-1">Subir plano / croquis</label>
                <input type="file" accept="image/*" onChange={onLayoutImageUpload} />
                {layoutImage && <img src={layoutImage} alt="Plano" className="mt-2 border max-h-72" />}
              </div>

              <div>
                <h3 className="font-medium">Tabla de cámaras</h3>
                <table className="w-full border mt-2">
                  <thead className="bg-gray-100"><tr><th className="p-2">N.º</th><th className="p-2">Ubicación</th><th className="p-2">Modelo/Tipo</th><th className="p-2">IP / Canal</th></tr></thead>
                  <tbody>
                    {layoutTable.map((r, i) => (
                      <tr key={i} className="border-t">
                        <td className="p-2">{r.no}</td>
                        <td className="p-2"><input className="w-full" value={r.location} onChange={(e) => { const arr = [...layoutTable]; arr[i].location = e.target.value; setLayoutTable(arr); }} /></td>
                        <td className="p-2"><input className="w-full" value={r.model} onChange={(e) => { const arr = [...layoutTable]; arr[i].model = e.target.value; setLayoutTable(arr); }} /></td>
                        <td className="p-2"><input className="w-full" value={r.ip} onChange={(e) => { const arr = [...layoutTable]; arr[i].ip = e.target.value; setLayoutTable(arr); }} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="mt-2"><button onClick={addLayoutRow} className="px-3 py-1 border rounded">Agregar cámara</button></div>
              </div>

              <div className="flex gap-2 mt-2"><button onClick={saveAllData} className="bg-blue-600 text-white px-4 py-2 rounded">Guardar Layout</button><button onClick={exportPDF} className="px-4 py-2 border rounded">Exportar PDF</button></div>
            </div>
          )}

          {activeDoc === "mantenimiento" && (
            <div className="space-y-3">
              <div className="grid md:grid-cols-3 gap-2">
                <input type="date" className="border p-2 rounded" value={mantDate} onChange={(e) => setMantDate(e.target.value)} />
                <input className="border p-2 rounded" placeholder="Técnico" value={mantTech} onChange={(e) => setMantTech(e.target.value)} />
                <div />
              </div>

              <div>
                <h4 className="font-medium">Componentes revisados</h4>
                <table className="w-full border mt-2">
                  <thead className="bg-gray-100"><tr><th className="p-2">Componente</th><th className="p-2">Estado</th><th className="p-2">Acción realizada</th></tr></thead>
                  <tbody>
                    {mantRows.map((r, i) => (
                      <tr key={i} className="border-t">
                        <td className="p-2"><input className="w-full" value={r.component} onChange={(e) => { const arr = [...mantRows]; arr[i].component = e.target.value; setMantRows(arr); }} /></td>
                        <td className="p-2"><input className="w-full" value={r.state} onChange={(e) => { const arr = [...mantRows]; arr[i].state = e.target.value; setMantRows(arr); }} /></td>
                        <td className="p-2"><input className="w-full" value={r.action} onChange={(e) => { const arr = [...mantRows]; arr[i].action = e.target.value; setMantRows(arr); }} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="mt-2"><button onClick={addMantRow} className="px-3 py-1 border rounded">Agregar fila</button></div>
              </div>

              <div className="flex gap-2"><button onClick={saveAllData} className="bg-blue-600 text-white px-4 py-2 rounded">Guardar</button><button onClick={exportPDF} className="px-4 py-2 border rounded">Exportar PDF</button></div>
            </div>
          )}

          {activeDoc === "visita" && (
            <div className="space-y-3">
              <div className="grid md:grid-cols-2 gap-2"><input type="date" className="border p-2 rounded" value={visitaDate} onChange={(e) => setVisitaDate(e.target.value)} /><input className="border p-2 rounded" placeholder="Responsable" value={visitaResponsible} onChange={(e) => setVisitaResponsible(e.target.value)} /></div>

              <div>
                <h4 className="font-medium">Observaciones</h4>
                <textarea className="w-full border p-2 rounded" rows={3} value={visitaTempObs} onChange={(e) => setVisitaTempObs(e.target.value)} placeholder="Escribe una observación y presiona Agregar" />
                <div className="mt-2 flex gap-2"><button onClick={addVisitaObs} className="px-3 py-1 border rounded">Agregar</button></div>
                <ol className="mt-2 list-decimal ml-6">
                  {visitaObs.map((o, i) => <li key={i} className="mb-1">{o}</li>)}
                </ol>
              </div>

              <div className="flex gap-2"><button onClick={saveAllData} className="bg-blue-600 text-white px-4 py-2 rounded">Guardar visita</button><button onClick={exportPDF} className="px-4 py-2 border rounded">Exportar PDF</button></div>
            </div>
          )}

        </main>
      </div>
    </div>
  );
}
