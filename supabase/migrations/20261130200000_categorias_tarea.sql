-- Categorías de las tareas que crea la familia. En el formulario salen como "Tipo": Ocio o Educativa.
-- tarea.tipo sigue diciendo dónde se hace la tarea: 'personal' = en casa, 'escolar' = en el colegio.
-- Pictogramas de ARASAAC (CC BY-NC-SA): 11653 "tiempo libre, ocio" y 8098 "educación".
insert into public.categoria (nombre, pictograma_url) values
  ('Ocio',      'https://static.arasaac.org/pictograms/11653/11653_300.png'),
  ('Educativa', 'https://static.arasaac.org/pictograms/8098/8098_300.png')
on conflict (nombre) do nothing;
