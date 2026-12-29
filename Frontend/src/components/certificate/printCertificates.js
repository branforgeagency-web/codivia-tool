// Opens the print dialog (Save as PDF) with only these certificates, one A4 landscape page each.
// `sheets` are .cvcert-wrap elements; copies are printed, so the page itself is not touched.
export function printCertificates(sheets, fileName) {
  document.querySelectorAll('.cvcert-print').forEach((old) => old.remove());
  const root = document.createElement('div');
  root.className = 'cvcert-print';
  root.setAttribute('aria-hidden', 'true');
  sheets.forEach((sheet) => root.appendChild(sheet.cloneNode(true)));
  const page = document.createElement('style');
  page.textContent = '@page { size: A4 landscape; margin: 0; }';
  root.prepend(page);

  const title = document.title;
  const cleanUp = () => {
    window.removeEventListener('afterprint', cleanUp);
    document.body.classList.remove('cvcert-printing');
    document.title = title;
    root.remove();
  };
  window.addEventListener('afterprint', cleanUp);
  document.body.appendChild(root);
  document.body.classList.add('cvcert-printing');
  document.title = fileName; // browsers suggest it as the PDF name
  window.print();
}
