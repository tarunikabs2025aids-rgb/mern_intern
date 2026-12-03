
const Task = require('../Models/Task')

// CREATE TASK
const createTask = async (req, res,next) => {
    try {
        const { title, description,status, priority} = req.body;

        const task = new Task({ title, description,status, priority, user: req.user._id });
        await task.save();

        res.status(201).json({
            msg: "task created",
            data: task
        });
    } catch (error) {
        next(error)
    }
}

// GET ALL TASKS
const getTasks = async (req, res,next) => {
    try {
        const tasks = await Task.find({ user: req.user._id })
        res.status(200).json({
            data: tasks
        });
    } catch (error) {
        next(error)
    }
}

// GET TASK BY ID
const getTaskById = async (req, res,next) => {
    try {
        const task = await Task.findById(req.params.id,{user: req.user._id});

        if (!task) {
            return res.status(404).json({
                msg: "Task not found"
            });
        }

        res.status(200).json({
            data: task
        });
    } catch (error) {
        next(error)
    }
}


// UPDATE TASK
const updateTask = async (req, res,next) => {
    try {
        const task = await Task.findByIdAndUpdate(
            req.params.id,
            req.body,
            { user: req.user._id },
            { new: true, runValidators: true }
        );

        if (!task) {
            return res.status(404).json({
                msg: "Task not found"
            });
        }

        res.status(200).json({
            msg: "Task updated successfully",
            data: task
        });
    } catch (error) {
        next(error)
    }
}

// DELETE TASK
const deleteTask = async (req, res,next) => {
    try {
        const task = await Task.findByIdAndDelete(req.params.id,{user: req.user._id});

        if (!task) {
            return res.status(404).json({
                msg: "Task not found"
            });
        }

        res.status(200).json({
            msg: "Task deleted successfully",
            data: task
        });
    } catch (error) {
        next(error)
    }
}

// EXPORT ALL FUNCTIONS
module.exports = {
    createTask,
    getTasks,
    getTaskById,
    updateTask,
    deleteTask
}
