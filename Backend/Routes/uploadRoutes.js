
const express = require('express');
const router = express.Router();

const upload = require('../middleware/uploadMiddleware');
const { uploadCloudinary } = require('../Controller/uploadController');

router.post('/upload', upload.single('image'), (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: 'Please upload an image'
            });
        }

        res.status(200).json({
            success: true,
            message: 'Image uploaded successfully',
            file: req.file
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});
router.post('/uploadCloudinary', upload.single('image'), uploadCloudinary);
module.exports = router;
