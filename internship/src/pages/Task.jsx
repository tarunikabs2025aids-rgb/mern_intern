import TaskForm from "@/components/TaskForm"
import TaskList from "@/components/TaskList"
import { Button } from "@/components/ui/button"
import API from "@/services/api"
import { useEffect, useState } from "react"

const Task = () => {
    const [tasks,setTasks]=useState([])
    const [formData, setFormData] = useState({
        title: '',
        description: '',
        status: 'pending',
        priority: 'medium',
    })
    const [editing,setEditing]=useState(false)
    const [editId,setEditId]=useState(null)
    const fetchTasks=async()=>{
        try {
            const response = await API.get('/task')
            setTasks(response.data.data)
        } catch (error) {
            console.log("Error fetching tasks",error);
            
        }
    }
    useEffect(()=>{
        fetchTasks()
    },[])
    //creating and updating 
    const handleSubmit=async(e)=>{
        e.preventDefault()
        try {
            if(editing){
                await API.put(`/task/${editId}`,formData)
            }
            else{
                await API.post('/task/create',formData)
                alert('Task created successfully')
            }
        } catch (error) {
            console.log("Error saving Task",error);
            
        }
        fetchTasks()
        resetForm()
    }
    const resetForm=()=>{
        setFormData({
          title: '',
          description: '',
          status: 'pending',
          priority: 'medium',
        })
        setEditId(null)
        setEditing(false)
    }
    const handleEdit=(task)=>{
        setFormData({
            title:task.title,
            description:task.description,
            status:task.status,
            priority:task.priority
        })
        setEditId(task._id)
        setEditing(true)
    }
    const handleDelete=async(id)=>{
        try {
            await API.delete(`/task/${id}`)
            alert('Task deleted successfully')
            await fetchTasks()
        } catch (error) {
            console.log('Error deleting Task', error)
        }
    }
  return (
    <div className="bg-gray-100 p-6">
        <h1 className="text-3xl font-bold">Task management</h1>
        <p className="text-gray-200 mt-2">Manage daily Task</p>
        <section className="rounded-lg border bg-white shadow-sm">
            <header className="border-b p-4">
                <h2 className="text-xl font-semibold">
                    {editing ? "Edit Task" :"Create Task"}
                </h2>
            </header>
            <div className="p-4">
                <TaskForm formData={formData} setFormData={setFormData} onSubmit={handleSubmit} editing={editing}/>
                {editing && <Button>cancel Editing</Button>}
            </div>
        </section>
        <div className="text-xl font-bold">
            <h2>All Task:{tasks.length}</h2>
            <TaskList tasks={tasks} onEdit={handleEdit} onDelete={handleDelete}/>
        </div>
    </div>
  )
}
export default Task