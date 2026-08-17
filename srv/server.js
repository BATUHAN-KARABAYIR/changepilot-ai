import cds from '@sap/cds'
import express from 'express'
import multer from 'multer'
import AdmZip from 'adm-zip'
import fs from 'fs'
import path from 'path'

// Ensure uploads directory exists
const uploadDir = path.join(process.cwd(), 'uploads')
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true })
}

const upload = multer({ dest: 'uploads/temp/' })

cds.on('bootstrap', (app) => {
  app.post('/api/uploadAbap', upload.single('file'), (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded' })
      }

      const zipPath = req.file.path
      const extractDirName = `project_${Date.now()}`
      const extractPath = path.join(uploadDir, extractDirName)
      
      const zip = new AdmZip(zipPath)
      zip.extractAllTo(extractPath, true)
      
      // Cleanup temp zip
      fs.unlinkSync(zipPath)

      return res.status(200).json({
        message: 'File uploaded and extracted successfully',
        packagePath: extractPath
      })
    } catch (err) {
      console.error('Upload Error:', err)
      return res.status(500).json({ error: 'Failed to process ZIP file' })
    }
  })
})

export default cds.server
